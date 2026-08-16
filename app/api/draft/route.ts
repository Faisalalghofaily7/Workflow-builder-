import { callClaude, errorResponse, LaneError } from "@/lib/anthropic";
import { docPrompt } from "@/lib/prompts";
import { cleanMd } from "@/lib/text";
import type { Spec } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    let body: { spec?: unknown; template?: unknown };
    try {
      body = await request.json();
    } catch {
      throw new LaneError("The request body was not valid JSON.", 400);
    }

    const spec = body.spec;
    if (!spec || typeof spec !== "object") {
      throw new LaneError("No process structure was sent. Draw the diagram first.", 400);
    }

    const template = typeof body.template === "string" ? body.template.trim() : "";
    if (!template) {
      throw new LaneError("The document template was empty.", 400);
    }

    const raw = await callClaude(docPrompt(spec as Spec, template));
    const doc = cleanMd(raw);

    if (!doc) {
      throw new LaneError("The document came back empty. Run it again.", 502);
    }

    return Response.json({ doc });
  } catch (err) {
    const { body, status } = errorResponse(err);
    return Response.json(body, { status });
  }
}
