// How strong the computer plays. Stockfish can weaken itself ("Skill Level"),
// but its weakest setting is still about 1320 Elo: far too strong for someone
// who has just learned the moves. So the three lowest levels are our own:
// the engine looks only a little way ahead, and we then pick one of its
// candidate moves, or now and then any legal move at all, the way a beginner
// overlooks things. The three highest levels use Stockfish's own setting.
// No imports from the app, so scripts/levels can load this file directly.
import { Chess } from "chess.js";

export type LevelId = "beginner" | "novice" | "casual" | "club" | "strong" | "max";

export interface Level {
  id: LevelId;
  /** How many half-moves ahead the engine looks. */
  depth: number;
  /** Stockfish's "Skill Level", 0 (weakest) to 20 (full strength). */
  skill: number;
  /** How many candidate moves to ask the engine for. */
  lines: number;
  /** Chance of playing any legal move instead of a candidate. */
  random: number;
  /** Candidates this many centipawns worse than the best are still played. */
  margin: number;
}

/** Weakest first. */
export const LEVELS: readonly Level[] = [
  { id: "beginner", depth: 1, skill: 20, lines: 5, random: 0.3, margin: 300 },
  { id: "novice", depth: 3, skill: 20, lines: 4, random: 0.12, margin: 150 },
  { id: "casual", depth: 5, skill: 20, lines: 3, random: 0.04, margin: 70 },
  { id: "club", depth: 10, skill: 9, lines: 1, random: 0, margin: 0 },
  { id: "strong", depth: 12, skill: 14, lines: 1, random: 0, margin: 0 },
  { id: "max", depth: 18, skill: 20, lines: 1, random: 0, margin: 0 },
];
export const DEFAULT_LEVEL: LevelId = "casual";

export function levelOf(id: string | null | undefined): Level {
  return LEVELS.find((level) => level.id === id) ?? LEVELS.find((level) => level.id === DEFAULT_LEVEL)!;
}

/** A candidate move with the engine's score, seen from White's side. */
export interface Candidate {
  score: { kind: "cp"; value: number } | { kind: "mate"; value: number } | { kind: "over" };
  pv: readonly string[];
}

/** Every legal move in engine notation ("e2e4", "e7e8q"). */
export function legalMoves(fen: string): string[] {
  return new Chess(fen)
    .moves({ verbose: true })
    .map((move) => move.from + move.to + (move.promotion ?? ""));
}

const MATE = 100_000;

/** One number for a candidate, higher = better for the side to move. */
function worth(candidate: Candidate, whiteToMove: boolean): number {
  const sign = whiteToMove ? 1 : -1;
  const { score } = candidate;
  if (score.kind === "cp") return score.value * sign;
  if (score.kind === "mate") {
    // A quicker mate is worth more; being mated later is less bad.
    const mine = score.value * sign > 0;
    return mine ? MATE - Math.abs(score.value) : -MATE + Math.abs(score.value);
  }
  return 0;
}

/**
 * The move the computer plays at `level`.
 * - `best` is the engine's own choice (already weakened on the upper levels).
 * - `candidates` are the engine's lines, best first.
 * - `random` returns a number from 0 up to 1; passed in so tests can fix it.
 * Returns null only when there is no legal move.
 */
export function pickMove(
  fen: string,
  level: Level,
  best: string | null,
  candidates: readonly Candidate[],
  random: () => number = Math.random,
): string | null {
  const legal = legalMoves(fen);
  if (legal.length === 0) return null;
  const any = () => legal[Math.floor(random() * legal.length)];
  const usable = candidates.filter((line) => line.pv[0] && legal.includes(line.pv[0]));
  const fallback = best && legal.includes(best) ? best : (usable[0]?.pv[0] ?? any());

  // The upper levels trust the engine's (weakened) choice as it is.
  if (level.random === 0 && level.margin === 0) return fallback;
  if (usable.length === 0) return fallback;

  const whiteToMove = fen.split(" ")[1] !== "b";
  const top = worth(usable[0], whiteToMove);
  // Even a beginner sees a checkmate in one when it is the best move.
  if (top === MATE - 1 && level.id !== "beginner") return usable[0].pv[0];
  if (random() < level.random) return any();
  const close = usable.filter((line) => top - worth(line, whiteToMove) <= level.margin);
  return close[Math.floor(random() * close.length)].pv[0];
}
