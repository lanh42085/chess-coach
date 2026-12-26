// How strong the computer plays, as a list of levels named by Elo.
//
// From 1320 up we use Stockfish's own strength limit (UCI_Elo). Its numbers
// were calibrated by the Stockfish team at 120 seconds + 1 second a move
// against the CCRL engine rating list, give or take 100; here the engine
// thinks for less than a second, so it plays a little below the label.
//
// Stockfish cannot go below 1320, far too strong for someone who has just
// learned the moves. The lower levels are our own: the engine looks only a
// little way ahead, and we then pick one of its candidate moves, or now and
// then any legal move at all, the way a beginner overlooks things. Their
// Elo is an estimate from games against the 1320 level
// (scripts/levels/match.mjs).
//
// No imports from the app, so that script can load this file directly.
import { Chess } from "chess.js";

export type LevelId = "400" | "700" | "1000" | "1300" | "1500" | "1800" | "2100" | "2400" | "max";

export interface Level {
  id: LevelId;
  /** Stockfish's UCI_Elo; null when the engine itself is not limited. */
  engineElo: number | null;
  /** How many half-moves ahead the engine looks... */
  depth: number | null;
  /** ...or how many milliseconds it thinks. */
  movetime: number | null;
  /** How many candidate moves to ask the engine for. */
  lines: number;
  /** Chance of playing any legal move instead of a candidate. */
  random: number;
  /** Candidates this many centipawns worse than the best are still played. */
  margin: number;
}

/** How long the engine thinks on the levels it limits itself. */
const THINK_MS = 700;
const engineLevel = (id: LevelId, engineElo: number): Level => ({
  id,
  engineElo,
  depth: null,
  movetime: THINK_MS,
  lines: 1,
  random: 0,
  margin: 0,
});
const ownLevel = (id: LevelId, depth: number, lines: number, random: number, margin: number): Level => ({
  id,
  engineElo: null,
  depth,
  movetime: null,
  lines,
  random,
  margin,
});

/** Weakest first. */
export const LEVELS: readonly Level[] = [
  // Measured 26/12/2026, 24 to 30 games a pair: the 1320 level scored 21/24
  // against "1000" (about 340 Elo apart), "1000" 26/30 against "700" (about
  // 325) and "700" 25/30 against "400" (about 280).
  ownLevel("400", 1, 5, 0.36, 300),
  ownLevel("700", 2, 4, 0.3, 250),
  ownLevel("1000", 3, 4, 0.19, 200),
  // The lowest the engine goes: 1320.
  engineLevel("1300", 1320),
  engineLevel("1500", 1500),
  engineLevel("1800", 1800),
  engineLevel("2100", 2100),
  engineLevel("2400", 2400),
  { id: "max", engineElo: null, depth: 18, movetime: null, lines: 1, random: 0, margin: 0 },
];
export const DEFAULT_LEVEL: LevelId = "1000";

/** Level names used before the levels were named by Elo. */
const OLD_NAMES: Record<string, LevelId> = {
  beginner: "400",
  novice: "700",
  casual: "1000",
  club: "1500",
  strong: "2100",
};

/** True for a level name we know, current or old. */
export function isLevelName(id: unknown): id is string {
  return typeof id === "string" && (id in OLD_NAMES || LEVELS.some((level) => level.id === id));
}

export function levelOf(id: string | null | undefined): Level {
  const wanted = (id && OLD_NAMES[id]) || id || DEFAULT_LEVEL;
  return LEVELS.find((level) => level.id === wanted) ?? LEVELS.find((level) => level.id === DEFAULT_LEVEL)!;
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
 * - `best` is the engine's own choice (already weakened on the engine's levels).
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

  // The engine's own levels: trust its (weakened) choice as it is.
  if (level.random === 0 && level.margin === 0) return fallback;
  if (usable.length === 0) return fallback;

  const whiteToMove = fen.split(" ")[1] !== "b";
  const top = worth(usable[0], whiteToMove);
  // Even a beginner sees a checkmate in one when it is the best move.
  if (top === MATE - 1 && level !== LEVELS[0]) return usable[0].pv[0];
  if (random() < level.random) return any();
  const close = usable.filter((line) => top - worth(line, whiteToMove) <= level.margin);
  return close[Math.floor(random() * close.length)].pv[0];
}
