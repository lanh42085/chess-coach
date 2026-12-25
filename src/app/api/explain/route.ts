// POST /api/explain   body { notes } or { reason }  ->  { comment }
// Two questions for the language model about one move of a review:
// - notes: say the review's own notes in plain words. The model gets only
//   those notes and never analyses the game.
// - reason: for a weak move none of our rules explains, say WHY it is worse.
//   The model sees the position and the engine's lines; the engine stays the
//   judge of which move is better.
// Signed-in users only, with a daily limit, because every call costs money.
import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import type { NextRequest } from "next/server";
import { currentUserId } from "@/lib/auth/server";
import { claimCall } from "@/lib/db/llmUsage";
import { checkComment } from "@/lib/llm/check";
import { DAILY_CALLS, LLM_MODEL, parseNotes } from "@/lib/llm/notes";
import { COMMENT_SCHEMA, SYSTEM_PROMPT, notesText, userPrompt } from "@/lib/llm/prompt";
import { REASON_MODEL, buildReason, parseReason } from "@/lib/llm/reason";
import { REASON_SYSTEM, reasonPrompt, reasonText } from "@/lib/llm/reasonPrompt";

// The reasoning model thinks before it answers: allow it more than the default time.
export const maxDuration = 60;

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
  const sent = (body ?? {}) as { notes?: unknown; reason?: unknown };
  // What to ask, and the text the answer is checked against.
  let job: { model: string; system: string; prompt: string; source: string; effort: "low" | "medium" };
  if (sent.reason !== undefined) {
    const request = parseReason(sent.reason);
    const input = request && buildReason(request);
    if (!input) return error("bad-request", 400);
    job = {
      model: REASON_MODEL,
      system: REASON_SYSTEM,
      prompt: reasonPrompt(input),
      source: reasonText(input),
      effort: "medium",
    };
  } else {
    const notes = parseNotes(sent.notes);
    if (!notes) return error("bad-request", 400);
    job = {
      model: LLM_MODEL,
      system: SYSTEM_PROMPT,
      prompt: userPrompt(notes),
      source: notesText(notes),
      effort: "low",
    };
  }

  if (!process.env.ANTHROPIC_API_KEY) return error("unavailable", 503);
  if (!(await claimCall(userId, DAILY_CALLS))) return error("limit", 429);

  try {
    // The key is read from ANTHROPIC_API_KEY; it never leaves the server.
    const client = new Anthropic();
    const response = await client.messages.parse({
      model: job.model,
      // Room for the model's own thinking as well as the short answer.
      max_tokens: 6000,
      // The same long instructions go with every request: let the API reuse them.
      system: [{ type: "text", text: job.system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: job.prompt }],
      output_config: { effort: job.effort, format: jsonSchemaOutputFormat(COMMENT_SCHEMA) },
    });
    // A refusal or a cut-off answer: the review keeps its own sentences.
    if (response.stop_reason !== "end_turn" || !response.parsed_output) {
      console.error(`explain: model stopped with ${response.stop_reason}`);
      return error("unavailable", 502);
    }
    const comment = response.parsed_output.comment.trim();
    // Thrown away when it names a move or square it was not given.
    if (!checkComment(comment, job.source).ok) {
      console.error("explain: comment rejected by the check");
      return error("rejected", 502);
    }
    return Response.json({ comment });
  } catch (cause) {
    // Say why in the server log (never the key or the prompt): without this a
    // wrong key and a broken answer look the same from outside.
    if (cause instanceof Anthropic.APIError) {
      console.error(`explain: API error ${cause.status} ${cause.name}`);
      return error(cause instanceof Anthropic.RateLimitError ? "busy" : "unavailable", cause instanceof Anthropic.RateLimitError ? 503 : 502);
    }
    console.error(`explain: ${cause instanceof Error ? cause.name : "unknown error"}`);
    return error("unavailable", 502);
  }
}
