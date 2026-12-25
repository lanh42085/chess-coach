// Turning the review's own sentences into the notes the model receives, and
// checking notes that arrive at the server from a browser.
import type { ExplanationText } from "@/lib/explain/describe";
import type { MoveStory } from "@/lib/explain/lineStory";
import { strings } from "@/lib/strings";
import type { MoveNotes } from "./prompt";

export const LLM_MODEL = "claude-sonnet-5-6";
/** Calls to the model one account may make per day. */
export const DAILY_CALLS = 100;

const LINE_PREFIX = "Engine line:";

export interface MoveLabel {
  /** With its number: "18. Bxb6". */
  move: string;
  side: "White" | "Black";
  verdict: string;
  phase: string;
}

/**
 * The notes for a move, or null when there is nothing worth rewording. The
 * model is only asked about moves that went wrong: with the lesson our rules
 * found, or, when they found none, with the engine's lines told as facts
 * (`story`, only passed for a weak move).
 */
export function notesFor(
  label: MoveLabel,
  text: ExplanationText,
  story?: MoveStory | null,
): MoveNotes | null {
  if (text.alternative) return null;
  const line = text.better.find((sentence) => sentence.startsWith(LINE_PREFIX));
  const better = text.better.filter((sentence) => sentence !== line);
  if (text.principle) {
    return { ...label, happened: text.happened, idea: text.principle, better, line };
  }
  if (!story) return null;
  return {
    ...label,
    // "No simple reason" is our own shrug, not a fact about the game.
    happened: text.happened.filter((sentence) => sentence !== strings.explain.noReason),
    better,
    judgement: story.judgement,
    played: story.played,
    preferred: story.better,
  };
}

const MAX_SENTENCE = 400;
const MAX_SENTENCES = 12;

const isText = (value: unknown, max = MAX_SENTENCE): value is string =>
  typeof value === "string" && value.trim().length > 0 && value.length <= max;
const isList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length <= MAX_SENTENCES && value.every((item) => isText(item));

/**
 * Notes sent by a browser, checked field by field. Anything unexpected makes
 * the whole request invalid: this text goes into a prompt we pay for.
 */
export function parseNotes(value: unknown): MoveNotes | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (!isText(raw.move, 40) || !isText(raw.verdict, 40) || !isText(raw.phase, 40)) return null;
  if (raw.side !== "White" && raw.side !== "Black") return null;
  if (!isList(raw.happened)) return null;
  if (raw.better !== undefined && !isList(raw.better)) return null;
  if (raw.line !== undefined && !isText(raw.line)) return null;
  // Either the lesson, or the engine's lines that stand in for it.
  const story = isText(raw.judgement) && isList(raw.played) && isList(raw.preferred);
  if (isText(raw.idea)) {
    if (raw.happened.length === 0) return null;
  } else if (!story || raw.idea !== undefined) return null;
  if (!story && (raw.judgement !== undefined || raw.played !== undefined || raw.preferred !== undefined)) {
    return null;
  }
  return {
    move: raw.move,
    side: raw.side,
    verdict: raw.verdict,
    phase: raw.phase,
    happened: raw.happened,
    idea: raw.idea as string | undefined,
    better: raw.better as string[] | undefined,
    line: raw.line as string | undefined,
    judgement: raw.judgement as string | undefined,
    played: raw.played as string[] | undefined,
    preferred: raw.preferred as string[] | undefined,
  };
}
