// POST /api/explain   body { notes }  ->  { comment }
// Asks the language model to say the review's notes on one move in plain
// words. The model gets only those notes: it never analyses the game.
// Signed-in users only, with a daily limit, because every call costs money.
import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import type { NextRequest } from "next/server";
import { currentUserId } from "@/lib/auth/server";
import { claimCall } from "@/lib/db/llmUsage";
import { checkComment } from "@/lib/llm/check";
import { DAILY_CALLS, LLM_MODEL, parseNotes } from "@/lib/llm/notes";
import { COMMENT_SCHEMA, SYSTEM_PROMPT, notesText, userPrompt } from "@/lib/llm/prompt";

function error(code: string, status: number) {
  return Response.json({ error: code }, { status });
}

export async function POST(request: NextRequest) {
  // Only our own pages may call this, not another site using the visitor's cookies.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) {
    return error("forbidden", 403);
  }
  const userId = await currentUserId();
  if (!userId) return error("unauthorized", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return error("bad-request", 400);
  }
  const notes = parseNotes((body as { notes?: unknown } | null)?.notes);
  if (!notes) return error("bad-request", 400);

  if (!process.env.ANTHROPIC_API_KEY) return error("unavailable", 503);
  if (!(await claimCall(userId, DAILY_CALLS))) return error("limit", 429);

  try {
    // The key is read from ANTHROPIC_API_KEY; it never leaves the server.
    const client = new Anthropic();
    const response = await client.messages.parse({
      model: LLM_MODEL,
      max_tokens: 2000,
      // The same long instructions go with every request: let the API reuse them.
      system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: userPrompt(notes) }],
      output_config: { effort: "low", format: jsonSchemaOutputFormat(COMMENT_SCHEMA) },
    });
    // A refusal or a cut-off answer: the review keeps its own sentences.
    if (response.stop_reason !== "end_turn" || !response.parsed_output) {
      return error("unavailable", 502);
    }
    const comment = response.parsed_output.comment.trim();
    // Thrown away when it names a move or square the notes do not contain.
    if (!checkComment(comment, notesText(notes)).ok) return error("rejected", 502);
    return Response.json({ comment });
  } catch (cause) {
    if (cause instanceof Anthropic.RateLimitError) return error("busy", 503);
    if (cause instanceof Anthropic.APIError) return error("unavailable", 502);
    return error("unavailable", 502);
  }
}
