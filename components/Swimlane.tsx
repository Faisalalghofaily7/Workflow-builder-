import type { Actor, Spec, Step, Transition } from "@/lib/types";

/* ---------- swimlane renderer, ported from the prototype ---------- */

const LANE_W = 132;
const COL_W = 208;
const NODE_W = 158;
const NODE_H = 56;
const V_GAP = 20;
const PAD = 18;

export interface NodeBox {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

export interface Layout {
  actors: Actor[];
  actorIds: Record<string, number>;
  steps: Step[];
  trans: Transition[];
  order: Record<string, number>;
  pos: Record<string, NodeBox>;
  width: number;
  lanesH: number;
  laneY: number[];
  height: number;
  channelTop: number;
}

function xmlEsc(s: string | null | undefined): string {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrap(text: string | null | undefined, maxChars: number, maxLines: number): string[] {
  const words = String(text || "").split(/\s+/);
  let lines: string[] = [];
  let cur = "";
  for (let i = 0; i < words.length; i++) {
    const t = cur ? cur + " " + words[i] : words[i];
    if (t.length > maxChars && cur) {
      lines.push(cur);
      cur = words[i];
    } else {
      cur = t;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, maxChars - 1) + "…";
  }
  return lines;
}

export function buildLayout(spec: Spec): Layout {
  const actors: Actor[] = (spec.actors || []).slice();
  const steps: Step[] = (spec.steps || []).filter((s) => s && s.id);
  if (!steps.length) throw new Error("No steps were found in the process.");

  const byId: Record<string, Step> = {};
  let i: number;
  for (i = 0; i < steps.length; i++) byId[steps[i].id] = steps[i];

  const trans: Transition[] = (spec.transitions || []).filter(
    (t) => t && byId[t.from] && byId[t.to],
  );

  const actorIds: Record<string, number> = {};
  for (i = 0; i < actors.length; i++) actorIds[actors[i].id] = i;
  let hasOrphan = false;
  for (i = 0; i < steps.length; i++) {
    if (!(steps[i].actor in actorIds)) hasOrphan = true;
  }
  if (hasOrphan) {
    actors.push({ id: "_none", name: "Unassigned" });
    actorIds["_none"] = actors.length - 1;
  }

  const adj: Record<string, string[]> = {};
  for (i = 0; i < steps.length; i++) adj[steps[i].id] = [];
  for (i = 0; i < trans.length; i++) adj[trans[i].from].push(trans[i].to);

  let startStep: Step | null = null;
  for (i = 0; i < steps.length; i++)
    if (steps[i].kind === "start") {
      startStep = steps[i];
      break;
    }
  if (!startStep) startStep = steps[0];

  const order: Record<string, number> = {};
  let oi = 0;
  const seen: Record<string, boolean> = {};
  const queue: string[] = [startStep.id];
  seen[startStep.id] = true;
  while (queue.length) {
    const id = queue.shift() as string;
    order[id] = oi++;
    for (i = 0; i < adj[id].length; i++) {
      const n = adj[id][i];
      if (!seen[n]) {
        seen[n] = true;
        queue.push(n);
      }
    }
  }
  for (i = 0; i < steps.length; i++) if (!(steps[i].id in order)) order[steps[i].id] = oi++;

  const col: Record<string, number> = {};
  for (i = 0; i < steps.length; i++) col[steps[i].id] = 0;
  const sorted = steps.slice().sort((a, b) => order[a.id] - order[b.id]);
  for (i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    const outs = adj[s.id];
    for (let k = 0; k < outs.length; k++) {
      const to = outs[k];
      if (order[to] > order[s.id] && col[to] < col[s.id] + 1) col[to] = col[s.id] + 1;
    }
  }

  const occ: Record<string, number> = {};
  const sub: Record<string, number> = {};
  let maxCol = 0;
  for (i = 0; i < sorted.length; i++) {
    const st = sorted[i];
    const lane = st.actor in actorIds ? st.actor : "_none";
    const key = lane + ":" + col[st.id];
    occ[key] = occ[key] || 0;
    sub[st.id] = occ[key];
    occ[key]++;
    if (col[st.id] > maxCol) maxCol = col[st.id];
  }

  const laneRows: number[] = [];
  for (i = 0; i < actors.length; i++) laneRows.push(1);
  for (i = 0; i < steps.length; i++) {
    const ln = steps[i].actor in actorIds ? steps[i].actor : "_none";
    const idx = actorIds[ln];
    if (sub[steps[i].id] + 1 > laneRows[idx]) laneRows[idx] = sub[steps[i].id] + 1;
  }

  const laneY: number[] = [];
  let y = 0;
  for (i = 0; i < actors.length; i++) {
    laneY.push(y);
    y += PAD * 2 + laneRows[i] * NODE_H + (laneRows[i] - 1) * V_GAP;
  }
  const lanesH = y;

  const pos: Record<string, NodeBox> = {};
  for (i = 0; i < steps.length; i++) {
    const sp = steps[i];
    const lid = sp.actor in actorIds ? sp.actor : "_none";
    const li = actorIds[lid];
    const nx = LANE_W + col[sp.id] * COL_W + (COL_W - NODE_W) / 2;
    const ny = laneY[li] + PAD + sub[sp.id] * (NODE_H + V_GAP);
    pos[sp.id] = {
      x: nx,
      y: ny,
      w: NODE_W,
      h: NODE_H,
      cx: nx + NODE_W / 2,
      cy: ny + NODE_H / 2,
    };
  }

  let backCount = 0;
  for (i = 0; i < trans.length; i++) if (order[trans[i].to] <= order[trans[i].from]) backCount++;
  const channelH = backCount ? 26 + backCount * 16 : 16;

  return {
    actors,
    actorIds,
    steps,
    trans,
    order,
    pos,
    width: LANE_W + (maxCol + 1) * COL_W + 24,
    lanesH,
    laneY,
    height: lanesH + channelH,
    channelTop: lanesH,
  };
}

export function renderSvg(L: Layout): string {
  const p: string[] = [];
  let i: number;
  const W = L.width;
  const H = L.height;

  p.push(
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      W +
      '" height="' +
      H +
      '" viewBox="0 0 ' +
      W +
      " " +
      H +
      '" font-family="IBM Plex Sans, IBM Plex Sans Arabic, sans-serif">',
  );
  p.push(
    '<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#5C6462"/></marker></defs>',
  );
  p.push('<rect width="' + W + '" height="' + H + '" fill="#FFFFFF"/>');

  for (i = 0; i < L.actors.length; i++) {
    const top = L.laneY[i];
    const bot = i + 1 < L.actors.length ? L.laneY[i + 1] : L.lanesH;
    const h = bot - top;
    p.push(
      '<rect x="0" y="' +
        top +
        '" width="' +
        W +
        '" height="' +
        h +
        '" fill="' +
        (i % 2 ? "#F6F6F3" : "#FFFFFF") +
        '"/>',
    );
    p.push('<rect x="0" y="' + top + '" width="' + LANE_W + '" height="' + h + '" fill="#EDEDE8"/>');
    p.push('<line x1="0" y1="' + top + '" x2="' + W + '" y2="' + top + '" stroke="#D6D6CE"/>');
    const nm = wrap(L.actors[i].name, 15, 3);
    const ty = top + h / 2 - (nm.length - 1) * 8;
    for (let q = 0; q < nm.length; q++) {
      p.push(
        '<text x="' +
          LANE_W / 2 +
          '" y="' +
          (ty + q * 16) +
          '" text-anchor="middle" font-size="12.5" font-weight="600" fill="#16191A">' +
          xmlEsc(nm[q]) +
          "</text>",
      );
    }
  }
  p.push(
    '<line x1="' + LANE_W + '" y1="0" x2="' + LANE_W + '" y2="' + L.lanesH + '" stroke="#B7BDB8"/>',
  );
  p.push('<line x1="0" y1="' + L.lanesH + '" x2="' + W + '" y2="' + L.lanesH + '" stroke="#D6D6CE"/>');

  let back = 0;
  for (i = 0; i < L.trans.length; i++) {
    const t = L.trans[i];
    const a = L.pos[t.from];
    const b = L.pos[t.to];
    if (!a || !b) continue;
    let d: string;
    let lx: number;
    let ly: number;
    if (L.order[t.to] > L.order[t.from] && b.x > a.x) {
      const mx = (a.x + a.w + b.x) / 2;
      d = "M" + (a.x + a.w) + " " + a.cy + " H" + mx + " V" + b.cy + " H" + (b.x - 3);
      lx = mx + 5;
      ly = (a.cy + b.cy) / 2 - 5;
      if (a.cy === b.cy) {
        lx = mx;
        ly = a.cy - 9;
      }
    } else {
      const ch = L.channelTop + 14 + back * 16;
      back++;
      d = "M" + a.cx + " " + (a.y + a.h) + " V" + ch + " H" + b.cx + " V" + (b.y + b.h + 3);
      lx = (a.cx + b.cx) / 2;
      ly = ch - 5;
    }
    p.push(
      '<path d="' + d + '" fill="none" stroke="#5C6462" stroke-width="1.3" marker-end="url(#ah)"/>',
    );
    if (t.label) {
      const lab = String(t.label).slice(0, 22);
      p.push(
        '<rect x="' +
          (lx - lab.length * 3.2 - 4) +
          '" y="' +
          (ly - 10) +
          '" width="' +
          (lab.length * 6.4 + 8) +
          '" height="14" fill="#FFFFFF"/>',
      );
      p.push(
        '<text x="' +
          lx +
          '" y="' +
          ly +
          '" text-anchor="middle" font-size="10.5" fill="#B23A2F" font-weight="600">' +
          xmlEsc(lab) +
          "</text>",
      );
    }
  }

  for (i = 0; i < L.steps.length; i++) {
    const s = L.steps[i];
    const n = L.pos[s.id];
    if (!n) continue;
    const term = s.kind === "start" || s.kind === "end";
    const dec = s.kind === "decision";
    if (dec) {
      const pts = [
        n.cx + "," + (n.y - 6),
        n.x + n.w + "," + n.cy,
        n.cx + "," + (n.y + n.h + 6),
        n.x + "," + n.cy,
      ].join(" ");
      p.push('<polygon points="' + pts + '" fill="#FDF3EE" stroke="#B23A2F" stroke-width="1.4"/>');
    } else if (term) {
      p.push(
        '<rect x="' +
          n.x +
          '" y="' +
          n.y +
          '" width="' +
          n.w +
          '" height="' +
          n.h +
          '" rx="' +
          n.h / 2 +
          '" fill="#16191A"/>',
      );
    } else {
      p.push(
        '<rect x="' +
          n.x +
          '" y="' +
          n.y +
          '" width="' +
          n.w +
          '" height="' +
          n.h +
          '" rx="2" fill="#FFFFFF" stroke="#16191A" stroke-width="1.3"/>',
      );
    }
    const lines = wrap(s.label, dec ? 16 : 20, 3);
    const fill = term ? "#F6F6F3" : "#16191A";
    const y0 = n.cy - (lines.length - 1) * 7 + 4;
    for (let m = 0; m < lines.length; m++) {
      p.push(
        '<text x="' +
          n.cx +
          '" y="' +
          (y0 + m * 14) +
          '" text-anchor="middle" font-size="12" fill="' +
          fill +
          '" font-weight="' +
          (term ? "600" : "400") +
          '">' +
          xmlEsc(lines[m]) +
          "</text>",
      );
    }
  }

  p.push("</svg>");
  return p.join("");
}

/** Build the diagram markup for a spec. Throws if the spec has no usable steps. */
export function specToSvg(spec: Spec): string {
  return renderSvg(buildLayout(spec));
}

export default function Swimlane({ markup }: { markup: string | null }) {
  if (!markup) {
    return (
      <div id="diagram">
        <p className="empty">The swimlane appears here. Lanes come from the actors you name.</p>
      </div>
    );
  }
  return <div id="diagram" className="fade" dangerouslySetInnerHTML={{ __html: markup }} />;
}
