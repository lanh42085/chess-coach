// Pure chess logic: no React, no DOM. Everything here takes plain data in
// and returns plain data out, which is what makes it easy to test.
//
// A position is described by a FEN string (the standard one-line text
// format for a chess position). chess.js knows the rules; these functions
// wrap it so the rest of the app never touches chess.js directly.
import { Chess, type Square } from "chess.js";

export const START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export type Color = "white" | "black";
export type PromotionPiece = "q" | "r" | "b" | "n";

/** One move that was played, plus the position it led to. */
export interface PlayedMove {
  /** Standard notation, e.g. "Nf3" or "exd5". */
  san: string;
  from: string;
  to: string;
  /** Position after the move. */
  fen: string;
}

export type DrawReason =
  | "stalemate"
  | "insufficient-material"
  | "fifty-move-rule"
  | "threefold-repetition";

export type GameStatus =
  | { kind: "playing" }
  | { kind: "checkmate"; winner: Color }
  | { kind: "draw"; reason: DrawReason };

export function turnOf(fen: string): Color {
  return new Chess(fen).turn() === "w" ? "white" : "black";
}

export function isCheck(fen: string): boolean {
  return new Chess(fen).isCheck();
}

/** For every piece that can move: the squares it may go to. */
export function legalDestinations(fen: string): Map<string, string[]> {
  const destinations = new Map<string, string[]>();
  for (const move of new Chess(fen).moves({ verbose: true })) {
    const targets = destinations.get(move.from) ?? [];
    // A promotion appears four times (one per piece); list the square once.
    if (!targets.includes(move.to)) targets.push(move.to);
    destinations.set(move.from, targets);
  }
  return destinations;
}

/** True when moving from -> to is a pawn reaching the last rank. */
export function isPromotion(fen: string, from: string, to: string): boolean {
  return new Chess(fen)
    .moves({ verbose: true, square: from as Square })
    .some((move) => move.to === to && move.isPromotion());
}

/**
 * Try to play a move. Returns the move and resulting position,
 * or null when the move is not legal.
 */
export function playMove(
  fen: string,
  from: string,
  to: string,
  promotion?: PromotionPiece,
): PlayedMove | null {
  const chess = new Chess(fen);
  try {
    const move = chess.move({ from, to, promotion });
    return { san: move.san, from: move.from, to: move.to, fen: chess.fen() };
  } catch {
    // chess.js throws on an illegal move.
    return null;
  }
}

/**
 * Position after `ply` half-moves. Ply 0 is the starting position,
 * ply 1 is after White's first move, ply 2 after Black's reply, and so on.
 */
export function fenAt(
  moves: readonly PlayedMove[],
  ply: number,
  startFen: string = START_FEN,
): string {
  return ply <= 0 ? startFen : moves[Math.min(ply, moves.length) - 1].fen;
}

/**
 * The parts of a FEN that define "the same position" for the repetition
 * rule: pieces, side to move, castling rights, en passant square.
 * The move counters at the end are ignored.
 */
function repetitionKey(fen: string): string {
  return fen.split(" ").slice(0, 4).join(" ");
}

/**
 * Status of the game at the last position in `fens`.
 * The whole list is needed because threefold repetition depends on history.
 */
export function gameStatus(fens: readonly string[]): GameStatus {
  const current = fens[fens.length - 1];
  const chess = new Chess(current);

  if (chess.isCheckmate()) {
    // The side to move is the one that got mated.
    return { kind: "checkmate", winner: chess.turn() === "w" ? "black" : "white" };
  }
  if (chess.isStalemate()) return { kind: "draw", reason: "stalemate" };
  if (chess.isInsufficientMaterial()) {
    return { kind: "draw", reason: "insufficient-material" };
  }
  if (chess.isDrawByFiftyMoves()) {
    return { kind: "draw", reason: "fifty-move-rule" };
  }
  const key = repetitionKey(current);
  if (fens.filter((fen) => repetitionKey(fen) === key).length >= 3) {
    return { kind: "draw", reason: "threefold-repetition" };
  }
  return { kind: "playing" };
}
