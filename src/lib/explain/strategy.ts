// Strategy: remarks about moves that lose no material. Pawn structure,
// trading when ahead, rooks on open files and the seventh rank, and a
// strong square for a knight.
// These are only mentioned when nothing more concrete explains a move.
import { Chess, type Move, type Square } from "chess.js";
import type { Color } from "@/lib/chess/game";
import { VALUES, exchangeValue, other, piecesOf, threatValue } from "./board";

const FILES = "abcdefgh";
const short = (color: Color) => (color === "white" ? "w" : "b");
const colorOf = (move: Move): Color => (move.color === "w" ? "white" : "black");
/** The rank as the player sees it: 1 is their own first rank. */
const relativeRank = (square: string, color: Color) =>
  color === "white" ? Number(square[1]) : 9 - Number(square[1]);

function pawnsOf(fen: string, color: Color): string[] {
  return piecesOf(fen, color)
    .filter((piece) => piece.piece === "p")
    .map((piece) => piece.square);
}

/** Files that hold two or more pawns of one side. */
function doubledFiles(pawns: readonly string[]): string[] {
  return [...FILES].filter((file) => pawns.filter((square) => square[0] === file).length > 1);
}

/** Pawns with no pawn of their own on a neighbouring file. */
function isolated(pawns: readonly string[]): string[] {
  return pawns.filter((square) => {
    const file = FILES.indexOf(square[0]);
    return !pawns.some((other) => Math.abs(FILES.indexOf(other[0]) - file) === 1);
  });
}

export type Damage = { how: "doubled" | "isolated"; where: string };

/** Does this move leave its own side with a new doubled or isolated pawn? */
export function structureDamage(move: Move): Damage | null {
  const mover = colorOf(move);
  const before = pawnsOf(move.before, mover);
  const after = pawnsOf(move.after, mover);

  const wasDoubled = doubledFiles(before);
  const newDoubled = doubledFiles(after).find((file) => !wasDoubled.includes(file));
  if (newDoubled) return { how: "doubled", where: newDoubled };

  const alone = isolated(after);
  if (alone.length > isolated(before).length) {
    const wasAlone = isolated(before);
    return { how: "isolated", where: alone.find((square) => !wasAlone.includes(square)) ?? alone[0] };
  }
  return null;
}

/** Material of `color` minus material of the other side, in pawns. */
export function materialLead(fen: string, color: Color): number {
  const sum = (side: Color) =>
    piecesOf(fen, side).reduce((total, piece) => total + VALUES[piece.piece], 0);
  return sum(color) - sum(other(color));
}

/** A piece taken for a piece of the same value that will be taken back. */
export function isTrade(move: Move): boolean {
  if (!move.captured || move.captured === "p") return false;
  if (VALUES[move.captured] !== VALUES[move.promotion ?? move.piece]) return false;
  return exchangeValue(move.before, move.to) === 0;
}

const safeAfter = (move: Move) => threatValue(move.after, move.to, other(colorOf(move))) === 0;

function isOpenFile(chess: Chess, file: string): boolean {
  for (let rank = 1; rank <= 8; rank += 1) {
    if (chess.get(`${file}${rank}` as Square)?.type === "p") return false;
  }
  return true;
}

/** A rook that goes to a file with no pawns, from a file that has some. Returns the file. */
export function rookToOpenFile(move: Move): string | null {
  if (move.piece !== "r" || move.from[0] === move.to[0]) return null;
  const chess = new Chess(move.after);
  if (!isOpenFile(chess, move.to[0]) || isOpenFile(new Chess(move.before), move.from[0])) return null;
  return safeAfter(move) ? move.to[0] : null;
}

/** A rook that arrives on the seventh rank, with pawns or the king to aim at. */
export function rookToSeventh(move: Move): boolean {
  const mover = colorOf(move);
  if (move.piece !== "r") return false;
  if (relativeRank(move.to, mover) !== 7 || relativeRank(move.from, mover) === 7) return false;
  const enemy = other(mover);
  const pawnsThere = pawnsOf(move.after, enemy).some((square) => square[1] === move.to[1]);
  let kingBehind = false;
  for (const row of new Chess(move.after).board()) {
    for (const cell of row) {
      if (cell && cell.type === "k" && cell.color === short(enemy)) {
        kingBehind = relativeRank(cell.square, mover) === 8;
      }
    }
  }
  return (pawnsThere || kingBehind) && safeAfter(move);
}

/**
 * A knight that lands on a strong square: far up the board, guarded by a
 * pawn, and no enemy pawn can ever attack it. Returns the square.
 */
export function knightOutpost(move: Move): string | null {
  const mover = colorOf(move);
  if (move.piece !== "n") return null;
  const rank = relativeRank(move.to, mover);
  if (rank !== 5 && rank !== 6) return null;
  const chess = new Chess(move.after);
  const guarded = chess
    .attackers(move.to as Square, short(mover))
    .some((square) => chess.get(square)?.type === "p");
  if (!guarded) return null;
  const file = FILES.indexOf(move.to[0]);
  const canBeChased = pawnsOf(move.after, other(mover)).some(
    (square) =>
      Math.abs(FILES.indexOf(square[0]) - file) === 1 && relativeRank(square, mover) > rank,
  );
  return !canBeChased && safeAfter(move) ? move.to : null;
}

/** The queen takes a pawn on the edge files (a, b, g or h). */
export function isPawnGrab(move: Move): boolean {
  return move.piece === "q" && move.captured === "p" && "abgh".includes(move.to[0]);
}
