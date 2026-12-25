// Browser side: ask our own server for the plain-words comment on one move.
// Answers are kept in the browser, so the same move is never paid for twice.
import { notesText, type MoveNotes } from "./prompt";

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

export function commentKey(notes: MoveNotes): string {
  return PREFIX + hash(notesText(notes));
}

/** The comment already written for these notes, if this browser has it. */
export function savedComment(notes: MoveNotes): string | null {
  try {
    return window.localStorage.getItem(commentKey(notes));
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

export async function fetchComment(notes: MoveNotes): Promise<CommentResult> {
  try {
    const response = await fetch("/api/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes }),
    });
    if (response.status === 401) return { error: "signed-out" };
    if (response.status === 429) return { error: "limit" };
    if (!response.ok) return { error: "failed" };
    const { comment } = (await response.json()) as { comment: string };
    try {
      window.localStorage.setItem(commentKey(notes), comment);
    } catch {
      // Storage full or blocked: the comment still shows this time.
    }
    return { comment };
  } catch {
    return { error: "failed" };
  }
}
