import type { Spec } from "./types";

/** Copied verbatim from the prototype. */
export function specPrompt(steps: string): string {
  return (
    "Read this business process and return its structure.\n\nPROCESS:\n" +
    steps +
    "\n\nReturn ONLY a JSON object, no preamble and no markdown fences:\n" +
    '{\n "processName": "short name",\n "actors": [{"id":"a1","name":"...","kind":"person|system|external"}],\n' +
    ' "steps": [{"id":"s1","actor":"a1","label":"short label, max 7 words","kind":"start|action|decision|end"}],\n' +
    ' "transitions": [{"from":"s1","to":"s2","label":"only for decision branches, otherwise empty"}],\n' +
    ' "businessRules": ["..."],\n "exceptions": ["..."],\n "systems": ["..."]\n}\n' +
    "Rules: ids must be a1.. and s1.. ; every step needs a valid actor id; include exactly one start step and at least one end step; every step must be connected by transitions; a decision step must have two or more outgoing transitions, each with a label; keep labels in the same language as the input; keep labels short enough to fit in a box."
  );
}

/** Copied verbatim from the prototype. */
export function docPrompt(spec: Spec, tpl: string): string {
  return (
    "You are a senior business analyst. Write a business requirements document from this process structure.\n\n" +
    "STRUCTURE (authoritative, invent nothing beyond it):\n" +
    JSON.stringify(spec) +
    "\n\nREQUIRED SECTIONS, in this order:\n" +
    tpl +
    "\n\nWrite in the same language as the labels in the structure. Use markdown: '## ' for section headings, and tables where a table is clearer. Be concrete and brief, this is a first draft for a human to edit. No preamble, start at the first section."
  );
}
