/** Text helpers ported from the prototype. */

/** True when the string contains Arabic characters. */
export function isAr(s: string | null | undefined): boolean {
  return /[؀-ۿ]/.test(s || "");
}

/** Pull the JSON object out of a model reply, tolerating fences and preamble. */
export function extractJson(t: string): unknown {
  const s = t.replace(/```json/gi, "").replace(/```/g, "").trim();
  const a = s.indexOf("{");
  const b = s.lastIndexOf("}");
  if (a === -1 || b === -1) throw new Error("JSON");
  return JSON.parse(s.slice(a, b + 1));
}

/** Strip markdown fences the model sometimes wraps the document in. */
export function cleanMd(t: string): string {
  return t
    .replace(/```markdown/gi, "")
    .replace(/```md/gi, "")
    .replace(/```/g, "")
    .trim();
}

/** Minimal markdown -> HTML for the document preview. */
export function md2html(md: string): string {
  const lines = md.split("\n");
  let out = "";
  let list: "ul" | "ol" | null = null;
  let tbl = false;

  function inline(t: string): string {
    return t
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");
  }
  function closeList() {
    if (list) {
      out += "</" + list + ">";
      list = null;
    }
  }
  function closeTbl() {
    if (tbl) {
      out += "</tbody></table>";
      tbl = false;
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      closeList();
      closeTbl();
      continue;
    }
    if (line.charAt(0) === "|" && line.charAt(line.length - 1) === "|") {
      const cells = line.slice(1, -1).split("|");
      let sep = true;
      let c: number;
      for (c = 0; c < cells.length; c++) {
        cells[c] = cells[c].trim();
        if (!/^:?-{2,}:?$/.test(cells[c])) sep = false;
      }
      if (sep) continue;
      if (!tbl) {
        closeList();
        out += "<table><thead><tr>";
        for (c = 0; c < cells.length; c++) out += "<th>" + inline(cells[c]) + "</th>";
        out += "</tr></thead><tbody>";
        tbl = true;
      } else {
        out += "<tr>";
        for (c = 0; c < cells.length; c++) out += "<td>" + inline(cells[c]) + "</td>";
        out += "</tr>";
      }
      continue;
    }
    closeTbl();
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      closeList();
      out += "<h" + h[1].length + ">" + inline(h[2]) + "</h" + h[1].length + ">";
      continue;
    }
    const ul = line.match(/^[-*•]\s+(.*)$/);
    if (ul) {
      if (list !== "ul") {
        closeList();
        out += "<ul>";
        list = "ul";
      }
      out += "<li>" + inline(ul[1]) + "</li>";
      continue;
    }
    const ol = line.match(/^\d+[.)]\s+(.*)$/);
    if (ol) {
      if (list !== "ol") {
        closeList();
        out += "<ol>";
        list = "ol";
      }
      out += "<li>" + inline(ol[1]) + "</li>";
      continue;
    }
    closeList();
    out += "<p>" + inline(line) + "</p>";
  }
  closeList();
  closeTbl();
  return out;
}
