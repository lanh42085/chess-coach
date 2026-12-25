// Endgame remarks that rest on certain knowledge: the rules of the game
// (stalemate, not enough pieces to mate) and the endgame tablebase.
import { Chess } from "chess.js";
import type { Color } from "@/lib/chess/game";
import type { Tablebase, Wdl } from "@/lib/tablebase";
import { piecesOf } from "./board";

const other = (color: Color): Color => (color === "white" ? "black" : "white");

/** Can `color` still give checkmate with the pieces it has? */
export function canMate(fen: string, color: Color): boolean {
  const pieces = piecesOf(fen, color).map((item) => item.piece);
  if (pieces.some((piece) => piece === "p" || piece === "r" || piece === "q")) return true;
  const bishops = pieces.filter((piece) => piece === "b").length;
  const knights = pieces.filter((piece) => piece === "n").length;
  // Two knights cannot force mate; a lone bishop or knight cannot mate at all.
  return bishops >= 2 || (bishops >= 1 && knights >= 1);
}

/** The side to move has no legal move and is not in check. */
export function isStalemate(fen: string): boolean {
  return new Chess(fen).isStalemate();
}

export interface Verdict {
  before: Wdl;
  after: Wdl;
}

const RANK: Record<Wdl, number> = { loss: 0, draw: 1, win: 2 };

/** What the tablebase says a move threw away; null when it kept the result. */
export function verdictOf(table: Tablebase | null | undefined, uci: string): Verdict | null {
  const before = table?.result;
  const after = table?.moves[uci]?.result;
  if (!before || !after || RANK[after] >= RANK[before]) return null;
  return { before, after };
}

/**
 * King and queen, or king and rook, against a bare king: the piece the
 * stronger side `color` has, or null when the position is something else.
 */
export function basicMatePiece(fen: string, color: Color): "q" | "r" | null {
  const own = piecesOf(fen, color);
  if (piecesOf(fen, other(color)).length > 0 || own.length !== 1) return null;
  const piece = own[0].piece;
  return piece === "q" || piece === "r" ? piece : null;
}

/**
 * Full moves wasted on the way to mate by playing `uci`, according to the
 * tablebase; 0 when it is unknown or the move was the fastest.
 */
export function movesWasted(table: Tablebase | null | undefined, uci: string): number {
  const fastest = table?.mateIn;
  const played = table?.moves[uci]?.mateIn;
  if (table?.result !== "win" || table.moves[uci]?.result !== "win") return 0;
  if (fastest == null || played == null) return 0;
  return Math.max(0, Math.floor((played - fastest) / 2));
}
