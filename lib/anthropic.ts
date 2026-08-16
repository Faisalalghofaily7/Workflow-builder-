import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-sonnet-4-6";
export const MAX_TOKENS = 2000;

/** Thrown when something goes wrong that the UI should show the user. */
export class LaneError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = "LaneError";
    this.status = status;
  }
}

/**
 * Send one prompt to the Anthropic Messages API and return the text back.
 * The key is read from the server environment and never leaves this process.
 */
export async function callClaude(prompt: string): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new LaneError(
      "The server has no ANTHROPIC_API_KEY. Add one to .env.local and restart the server.",
      500,
    );
  }

  const client = new Anthropic({ apiKey });

  let message: Anthropic.Message;
  try {
    message = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      messages: [{ role: "user", content: prompt }],
    });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      throw new LaneError("The API key was rejected. Check ANTHROPIC_API_KEY.", 401);
    }
    if (err instanceof Anthropic.PermissionDeniedError) {
      throw new LaneError("The API key is not allowed to use this model.", 403);
    }
    if (err instanceof Anthropic.RateLimitError) {
      throw new LaneError("Rate limited by the API. Wait a moment and run it again.", 429);
    }
    if (err instanceof Anthropic.APIConnectionError) {
      throw new LaneError("Could not reach the API. Check the connection and run it again.", 502);
    }
    if (err instanceof Anthropic.APIError) {
      throw new LaneError(`The model call failed (${err.status}). Try again.`, 502);
    }
    throw new LaneError("The model call failed. Try again.", 502);
  }

  if (message.stop_reason === "refusal") {
    throw new LaneError("The model declined this request. Rephrase the process and try again.", 422);
  }

  let out = "";
  for (const block of message.content) {
    if (block.type === "text") out += block.text;
  }
  out = out.trim();

  if (!out) {
    throw new LaneError("The model returned nothing. Run it again.", 502);
  }
  return out;
}

/** Turn any thrown value into the JSON body plus status the routes return. */
export function errorResponse(err: unknown): { body: { error: string }; status: number } {
  if (err instanceof LaneError) {
    return { body: { error: err.message }, status: err.status };
  }
  console.error(err);
  return { body: { error: "Something failed on the server. Try again." }, status: 500 };
}
