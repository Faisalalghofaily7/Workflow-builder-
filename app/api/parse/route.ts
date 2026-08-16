import { callClaude, errorResponse, LaneError } from "@/lib/anthropic";
import { specPrompt } from "@/lib/prompts";
import { extractJson } from "@/lib/text";
import type { Spec } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    let body: { steps?: unknown };
    try {
      body = await request.json();
    } catch {
      throw new LaneError("The request body was not valid JSON.", 400);
    }

    const steps = typeof body.steps === "string" ? body.steps.trim() : "";
    if (!steps) {
      throw new LaneError("Add at least a few process steps first.", 400);
    }

    const raw = await callClaude(specPrompt(steps));

    let spec: Spec;
    try {
      spec = extractJson(raw) as Spec;
    } catch {
      throw new LaneError(
        "The structure came back malformed. Run it again, or split long steps onto separate lines.",
        502,
      );
    }

    if (!spec || typeof spec !== "object" || !Array.isArray(spec.steps) || !spec.steps.length) {
      throw new LaneError(
        "The structure came back without any steps. Run it again, or split long steps onto separate lines.",
        502,
      );
    }

    return Response.json({ spec });
  } catch (err) {
    const { body, status } = errorResponse(err);
    return Response.json(body, { status });
  }
}
