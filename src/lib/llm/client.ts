// Browser side: ask our own server for the plain-words comment on one move.
// Answers are kept in the browser, so the same move is never paid for twice.
import type { MoveNotes } from "./prompt";
import type { ReasonRequest } from "./reason";

/**
 * The two things the browser can ask for: the review's notes in plain words,
 * or, for a weak move no rule explains, the reason itself.
 */
export type Ask = { notes: MoveNotes } | { reason: ReasonRequest };

export type CommentResult = { comment: string } | { error: "signed-out" | "limit" | "failed" };

const PREFIX = "chess-coach:comment:";

/** A short, stable key for a text (djb2 hash). */
function hash(text: string): string {
  let value = 5381;
  for (let index = 0; index < text.length; index += 1) {
    value = ((value << 5) + value + text.charCodeAt(index)) >>> 0;
  }
  return value.toString(36);
}

export function commentKey(ask: Ask): string {
  return PREFIX + hash(JSON.stringify(ask));
}

/** The comment already written for this request, if this browser has it. */
export function savedComment(ask: Ask): string | null {
  try {
    return window.localStorage.getItem(commentKey(ask));
  } catch {
    return null;
  }
}

/** Forget every saved comment: called at sign-out, like the stored games. */
export function clearSavedComments(): void {
  try {
    const keys = Object.keys(window.localStorage).filter((key) => key.startsWith(PREFIX));
    for (const key of keys) window.localStorage.removeItem(key);
  } catch {
    // Storage blocked: nothing was saved either.
  }
}

export async function fetchComment(ask: Ask): Promise<CommentResult> {
  try {
    const response = await fetch("/api/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ask),
    });
    if (response.status === 401) return { error: "signed-out" };
    if (response.status === 429) return { error: "limit" };
    if (!response.ok) return { error: "failed" };
    const { comment } = (await response.json()) as { comment: string };
    try {
      window.localStorage.setItem(commentKey(ask), comment);
    } catch {
      // Storage full or blocked: the comment still shows this time.
    }
    return { comment };
  } catch {
    return { error: "failed" };
  }
}
