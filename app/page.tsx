"use client";

import { useState } from "react";
import Swimlane, { specToSvg } from "@/components/Swimlane";
import { EX_STEPS, EX_TPL } from "@/lib/example";
import { cleanMd, isAr, md2html } from "@/lib/text";
import type { Spec } from "@/lib/types";

type View = "diagram" | "doc" | "spec";
type DotKind = "" | "work" | "err";

async function postJson<T>(url: string, payload: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error("Could not reach the server. Check the connection and run it again.");
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // fall through to the status-based message below
  }

  if (!res.ok) {
    const message =
      data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string"
        ? (data as { error: string }).error
        : `The request failed (${res.status}). Try again.`;
    throw new Error(message);
  }
  return data as T;
}

function download(content: string, name: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Page() {
  const [steps, setSteps] = useState(EX_STEPS);
  const [template, setTemplate] = useState(EX_TPL);

  const [view, setView] = useState<View>("diagram");
  const [statusText, setStatusText] = useState("Ready");
  const [dot, setDot] = useState<DotKind>("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const [svg, setSvg] = useState<string | null>(null);
  const [specText, setSpecText] = useState("{ }");
  const [docText, setDocText] = useState("");
  const [docHtml, setDocHtml] = useState("");
  const [copyLabel, setCopyLabel] = useState("Copy document");

  function setStatus(text: string, kind: DotKind = "") {
    setStatusText(text);
    setDot(kind);
  }

  async function run() {
    const s = steps.trim();
    const tpl = template.trim() || EX_TPL;
    if (!s) {
      setErr("Add at least a few process steps first.");
      return;
    }
    setErr("");
    setBusy(true);

    try {
      setStatus("Reading the process…", "work");
      const { spec } = await postJson<{ spec: Spec }>("/api/parse", { steps: s });
      setSpecText(JSON.stringify(spec, null, 2));

      setStatus("Drawing lanes…", "work");
      setSvg(specToSvg(spec));

      setStatus("Drafting the document…", "work");
      const { doc } = await postJson<{ doc: string }>("/api/draft", { spec, template: tpl });

      const text = cleanMd(doc);
      setDocText(text);
      setDocHtml(md2html(text));

      setStatus(
        "Done — " +
          (spec.steps || []).length +
          " steps, " +
          (spec.actors || []).length +
          " lanes",
      );
    } catch (e) {
      setStatus("Stopped", "err");
      setErr((e instanceof Error && e.message) || "Something failed.");
      if (typeof console !== "undefined") console.error(e);
    } finally {
      setBusy(false);
    }
  }

  function copyDoc() {
    if (!docText) {
      setErr("Draft a document first.");
      return;
    }
    const reset = () => {
      setCopyLabel("Copied");
      setTimeout(() => setCopyLabel("Copy document"), 1400);
    };
    try {
      navigator.clipboard.writeText(docText).then(reset, () => {
        setErr("Copy was blocked. Select the text and copy it manually.");
      });
    } catch {
      setErr("Copy was blocked. Select the text and copy it manually.");
    }
  }

  const rtl = isAr(docText);

  return (
    <>
      <header>
        <div className="bar">
          <div className="mark">
            Lane<span>.</span>
          </div>
          <div className="tag">type the process &rarr; swimlane + drafted document</div>
        </div>
      </header>

      <main>
        <section className="panel">
          <div className="panel-hd">
            <h2>Input</h2>
            <div className="status">
              <span className={dot ? `dot ${dot}` : "dot"} />
              <span>{statusText}</span>
            </div>
          </div>
          <div className="panel-bd">
            <label className="fld" htmlFor="steps">
              Process steps
            </label>
            <p className="hint">
              One step per line. Name the actor, then what they do. Arrows, Arabic, and shorthand are
              all fine.
            </p>
            <textarea
              id="steps"
              spellCheck={false}
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
            />

            <label className="fld" htmlFor="template" style={{ marginTop: 16 }}>
              Document template
            </label>
            <p className="hint">The sections your BRD needs, in order.</p>
            <textarea
              id="template"
              spellCheck={false}
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
            />

            <div className="row">
              <button onClick={run} disabled={busy}>
                Draw and draft
              </button>
              <button
                className="ghost"
                onClick={() => {
                  setSteps(EX_STEPS);
                  setTemplate(EX_TPL);
                }}
              >
                Load example
              </button>
            </div>
            {err ? <div className="err-box">{err}</div> : null}
          </div>
        </section>

        <section className="panel">
          <div className="tabs" role="tablist">
            {(
              [
                ["diagram", "Diagram"],
                ["doc", "Document"],
                ["spec", "Spec"],
              ] as [View, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                className="tab"
                role="tab"
                aria-selected={view === key}
                onClick={() => setView(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="view" hidden={view !== "diagram"}>
            <Swimlane markup={svg} />
            <div className="row">
              <button
                className="ghost"
                onClick={() => {
                  if (!svg) {
                    setErr("Draw a diagram first.");
                    return;
                  }
                  download(svg, "swimlane.svg", "image/svg+xml");
                }}
              >
                Download SVG
              </button>
            </div>
          </div>

          <div className="view" hidden={view !== "doc"}>
            {docHtml ? (
              <div
                className="doc fade"
                dir={rtl ? "rtl" : "ltr"}
                dangerouslySetInnerHTML={{ __html: docHtml }}
              />
            ) : (
              <div className="doc">
                <p className="empty">
                  The drafted document appears here, built from the same parse as the diagram.
                </p>
              </div>
            )}
            <div className="row">
              <button className="ghost" onClick={copyDoc}>
                {copyLabel}
              </button>
              <button
                className="ghost"
                onClick={() => {
                  if (!docText) {
                    setErr("Draft a document first.");
                    return;
                  }
                  download(docText, "business-document.md", "text/markdown");
                }}
              >
                Download .md
              </button>
            </div>
          </div>

          <div className="view" hidden={view !== "spec"}>
            <p className="hint">
              One source of truth. The diagram is drawn from this and the document is written from
              this, so they cannot disagree.
            </p>
            <pre className="code">{specText}</pre>
          </div>
        </section>
      </main>

      <footer>
        Prototype &middot; the swimlane is drawn locally from the parsed spec, not written by the
        model
      </footer>
    </>
  );
}
