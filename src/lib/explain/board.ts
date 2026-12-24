// Questions about a position that the explanations need answered:
// who attacks what, what an exchange on a square is worth, and what a
// line of moves does to the material. Pure functions over FEN strings.
import { Chess, type Move, type Square } from "chess.js";
import type { Color } from "@/lib/chess/game";

export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";

/** The usual counting values: pawn 1, knight and bishop 3, rook 5, queen 9. */
export const VALUES: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export interface PieceAt {
  piece: PieceType;
  square: string;
}

const short = (color: Color) => (color === "white" ? "w" : "b");
export const other = (color: Color): Color => (color === "white" ? "black" : "white");

/** Every piece of one side, kings left out. */
export function piecesOf(fen: string, color: Color): PieceAt[] {
  const found: PieceAt[] = [];
  for (const row of new Chess(fen).board()) {
    for (const cell of row) {
      if (cell && cell.color === short(color) && cell.type !== "k") {
        found.push({ piece: cell.type, square: cell.square });
      }
    }
  }
  return found;
}

/** How many pieces of `by` attack `square` (for an own piece: defend it). */
export function countAttackers(fen: string, square: string, by: Color): number {
  return new Chess(fen).attackers(square as Square, short(by)).length;
}

export function attacks(fen: string, from: string, target: string, by: Color): boolean {
  return new Chess(fen)
    .attackers(target as Square, short(by))
    .includes(from as Square);
}

/**
 * The same position with the other side to move. Used to ask "what could the
 * opponent do if it were their turn?". Returns null when that makes no sense
 * (the side to move is in check).
 */
export function passTurn(fen: string): string | null {
  if (new Chess(fen).isCheck()) return null;
  const fields = fen.split(" ");
  fields[1] = fields[1] === "w" ? "b" : "w";
  fields[3] = "-"; // en passant is only valid for the original side to move
  try {
    return new Chess(fields.join(" ")).fen();
  } catch {
    return null;
  }
}

function exchange(chess: Chess, square: string): number {
  const captures = chess
    .moves({ verbose: true })
    .filter((move: Move) => move.to === square && move.captured)
    .sort((a: Move, b: Move) => VALUES[a.piece] - VALUES[b.piece]);
  const first = captures[0];
  if (!first || !first.captured) return 0;
  let gain = VALUES[first.captured];
  if (first.promotion) gain += VALUES[first.promotion] - VALUES.p;
  chess.move(first);
  const reply = exchange(chess, square);
  chess.undo();
  // Either side may stop capturing when going on would lose material.
  return Math.max(0, gain - reply);
}

/**
 * What the side to move wins, in pawns, by capturing on `square` and trading
 * there as long as it pays (each side always takes with its cheapest piece).
 * 0 means there is nothing to win on that square.
 */
export function exchangeValue(fen: string, square: string): number {
  return exchange(new Chess(fen), square);
}

/** What `color` could win on `square` if it were their move right now. */
export function threatValue(fen: string, square: string, color: Color): number {
  const toMove: Color = fen.split(" ")[1] === "w" ? "white" : "black";
  const position = toMove === color ? fen : passTurn(fen);
  return position ? exchangeValue(position, square) : 0;
}

export interface LineResult {
  /** The moves in standard notation, as far as they could be played. */
  sans: string[];
  /** Pieces each side lost along the line. */
  lost: Record<Color, PieceType[]>;
  /** Material change for the side that moves first; positive is good for it. */
  net: number;
  /** The same count after each half-move of the line. */
  netAfter: number[];
}

/**
 * Play a line of engine moves and count what was captured. The line is
 * followed for `plies` half-moves, then on to the end of any capture
 * sequence, so that an exchange is not cut off halfway.
 */
export function playLine(fen: string, uciMoves: readonly string[], plies = 6): LineResult {
  const chess = new Chess(fen);
  const first: Color = chess.turn() === "w" ? "white" : "black";
  const lost: Record<Color, PieceType[]> = { white: [], black: [] };
  const sans: string[] = [];
  const netAfter: number[] = [];
  let net = 0;

  for (let index = 0; index < uciMoves.length && index < plies + 6; index += 1) {
    const uci = uciMoves[index];
    let move: Move;
    try {
      move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    } catch {
      break;
    }
    if (index >= plies && !move.captured) {
      chess.undo();
      break;
    }
    sans.push(move.san);
    const mover: Color = move.color === "w" ? "white" : "black";
    const sign = mover === first ? 1 : -1;
    if (move.captured) {
      lost[other(mover)].push(move.captured);
      net += sign * VALUES[move.captured];
    }
    if (move.promotion) net += sign * (VALUES[move.promotion] - VALUES.p);
    netAfter.push(net);
  }
  return { sans, lost, net, netAfter };
}

/**
 * Remove pieces that were simply traded: a knight lost and a knight (or
 * bishop) won cancel out, leaving what one side really came out ahead.
 */
export function cancelTrades(
  mine: readonly PieceType[],
  theirs: readonly PieceType[],
): { lost: PieceType[]; won: PieceType[] } {
  const lost = [...mine].sort((a, b) => VALUES[b] - VALUES[a]);
  const won = [...theirs].sort((a, b) => VALUES[b] - VALUES[a]);
  for (let index = lost.length - 1; index >= 0; index -= 1) {
    const match = won.findIndex((piece) => VALUES[piece] === VALUES[lost[index]]);
    if (match !== -1) {
      lost.splice(index, 1);
      won.splice(match, 1);
    }
  }
  return { lost, won };
}
