// The game against the computer that is still being played, kept in the
// browser so a reload (or leaving the page by accident) does not lose it.
import { START_FEN, playMove, type Color, type PlayedMove, type PromotionPiece } from "@/lib/chess/game";
import { isLevelName, levelOf, type LevelId } from "./levels";

export interface OngoingGame {
  player: Color;
  level: LevelId;
  /** ISO date-time the game started. */
  startedAt: string;
  moves: PlayedMove[];
  /** How often the player asked for a hint or took a move back. */
  hints: number;
  takeBacks: number;
}

const KEY = "chess-coach:computer-game";
const MAX_MOVES = 1000;

const count = (value: unknown) =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 10_000 ? value : 0;

/**
 * Read a stored game. Nothing in storage is trusted: the moves are played
 * again from the start, and anything that does not fit gives null.
 */
export function parseOngoing(raw: string | null): OngoingGame | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const data = value as Record<string, unknown>;
  if (data.player !== "white" && data.player !== "black") return null;
  if (!isLevelName(data.level)) return null;
  if (typeof data.startedAt !== "string" || Number.isNaN(Date.parse(data.startedAt))) return null;
  if (!Array.isArray(data.moves) || data.moves.length > MAX_MOVES) return null;

  const moves: PlayedMove[] = [];
  let fen = START_FEN;
  for (const item of data.moves as unknown[]) {
    const stored = item as Partial<PlayedMove> | null;
    if (typeof stored?.from !== "string" || typeof stored.to !== "string" || typeof stored.san !== "string") {
      return null;
    }
    // "e8=Q" -> the piece the pawn became.
    const promotion = /=([QRBN])/.exec(stored.san)?.[1].toLowerCase() as PromotionPiece | undefined;
    const move = playMove(fen, stored.from, stored.to, promotion);
    if (!move) return null;
    moves.push(move);
    fen = move.fen;
  }
  return {
    player: data.player,
    // A game saved under an old level name carries on at the matching new level.
    level: levelOf(data.level).id,
    startedAt: new Date(data.startedAt).toISOString(),
    moves,
    hints: count(data.hints),
    takeBacks: count(data.takeBacks),
  };
}

export function loadOngoing(): OngoingGame | null {
  try {
    return parseOngoing(window.localStorage.getItem(KEY));
  } catch {
    return null; // storage blocked
  }
}

export function saveOngoing(game: OngoingGame): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(game));
  } catch {
    // Storage full or blocked: the game just is not kept across a reload.
  }
}

export function clearOngoing(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored anyway.
  }
}
