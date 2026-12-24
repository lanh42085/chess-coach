import type { Color } from "@/lib/chess/game";

/**
 * How good a position is, always from White's point of view.
 * - cp: centipawns (100 = one pawn ahead for White, negative = Black is ahead)
 * - mate: forced checkmate in `value` moves (positive: White mates)
 * - over: the game has ended in this position
 */
export type Score =
  | { kind: "cp"; value: number }
  | { kind: "mate"; value: number }
  | { kind: "over"; winner: Color | null };

/** One line the engine considers: its score and the moves it expects. */
export interface EngineLine {
  score: Score;
  /** Moves in engine notation, e.g. "e2e4", "e7e8q". */
  pv: string[];
}

/** What the engine found in one position. Best line first. */
export interface PositionEval {
  depth: number;
  lines: EngineLine[];
  /** Set instead of lines when the game is over in this position. */
  over?: Score;
}

export type MoveClass = "best" | "good" | "inaccuracy" | "mistake" | "blunder";

/** The verdict on one move of the game. */
export interface MoveReport {
  class: MoveClass;
  /** How much of the mover's winning chances the move gave away, 0 to 2. */
  loss: number;
  /** The engine's preferred move in engine notation, when there was one. */
  best?: string;
}
