// King safety: names for the checkmates the engine finds (back rank, a
// lured defender, a sacrifice on the pawn cover) and two habits around the
// king (its pawn wall, a king left in the middle).
// Geometry only, as in ./tactics.ts; ./explainMove.ts decides when to speak.
import { Chess, type Move, type Square } from "chess.js";
import type { Color } from "@/lib/chess/game";
import { other, passTurn, type PieceType } from "./board";

const FILES = "abcdefgh";
const short = (color: Color) => (color === "white" ? "w" : "b");
const homeRank = (color: Color) => (color === "white" ? 1 : 8);
const colorOf = (move: Move): Color => (move.color === "w" ? "white" : "black");

function kingSquare(chess: Chess, color: Color): string | null {
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell && cell.type === "k" && cell.color === short(color)) return cell.square;
    }
  }
  return null;
}

/** The king is on its first rank and its own pieces fill the squares in front. */
function boxedIn(chess: Chess, color: Color): boolean {
  const king = kingSquare(chess, color);
  if (!king || Number(king[1]) !== homeRank(color)) return false;
  const front = homeRank(color) + (color === "white" ? 1 : -1);
  const file = FILES.indexOf(king[0]);
  for (let f = Math.max(0, file - 1); f <= Math.min(7, file + 1); f += 1) {
    const piece = chess.get(`${FILES[f]}${front}` as Square);
    if (!piece || piece.color !== short(color)) return false;
  }
  return true;
}

/** Is `square` on the straight line strictly between `from` and `to`? */
function isBetween(from: string, to: string, square: string): boolean {
  const point = (name: string) => [FILES.indexOf(name[0]), Number(name[1])] as const;
  const [fx, fy] = point(from);
  const [tx, ty] = point(to);
  const [sx, sy] = point(square);
  const straight = fx === tx || fy === ty || Math.abs(fx - tx) === Math.abs(fy - ty);
  if (!straight) return false;
  const cross = (tx - fx) * (sy - fy) - (ty - fy) * (sx - fx);
  const inside =
    Math.min(fx, tx) <= sx && sx <= Math.max(fx, tx) && Math.min(fy, ty) <= sy && sy <= Math.max(fy, ty);
  return cross === 0 && inside && square !== from && square !== to;
}

export type MateShape =
  /** A sacrifice pulls away `piece`, which guarded the mating square or blocked the way to it. */
  | { kind: "lure-defender"; piece: PieceType }
  /** `piece` (queen or rook) is given up for a pawn next to the king. */
  | { kind: "pawn-cover-sac"; piece: PieceType }
  | { kind: "back-rank" };

/** Follows a line to checkmate (five half-moves at most) and names its shape. */
export function mateShape(fen: string, uciMoves: readonly string[]): MateShape | null {
  const start = new Chess(fen);
  const chess = new Chess(fen);
  const moves: Move[] = [];
  for (const uci of uciMoves.slice(0, 5)) {
    try {
      moves.push(chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }));
    } catch {
      return null;
    }
    if (chess.isCheckmate()) break;
  }
  if (!chess.isCheckmate() || moves.length % 2 === 0) return null;
  const first = moves[0];
  const last = moves[moves.length - 1];
  const loser = other(colorOf(first));

  if (moves.length === 3) {
    const [, answer, mate] = moves;
    const guards = start.attackers(mate.to as Square, short(loser));
    if (
      answer.to === first.to &&
      answer.captured &&
      answer.piece !== "k" &&
      (guards.includes(answer.from as Square) || isBetween(mate.from, mate.to, answer.from))
    ) {
      return { kind: "lure-defender", piece: answer.piece };
    }
  }
  if (moves.length >= 3 && (first.piece === "q" || first.piece === "r") && first.captured === "p") {
    const king = kingSquare(start, loser);
    const near =
      king !== null &&
      Math.abs(FILES.indexOf(king[0]) - FILES.indexOf(first.to[0])) <= 1 &&
      Math.abs(Number(king[1]) - Number(first.to[1])) <= 1;
    if (near) return { kind: "pawn-cover-sac", piece: first.piece };
  }
  const heavy = (last.promotion ?? last.piece) === "q" || (last.promotion ?? last.piece) === "r";
  if (heavy && Number(last.to[1]) === homeRank(loser) && boxedIn(chess, loser)) {
    return { kind: "back-rank" };
  }
  return null;
}

/** Could the opponent of `color` mate on the back rank if it were their move? */
export function backRankThreat(fen: string, color: Color): boolean {
  const theirs = fen.split(" ")[1] === short(other(color)) ? fen : passTurn(fen);
  if (!theirs) return false;
  const chess = new Chess(theirs);
  if (!boxedIn(chess, color)) return false;
  for (const move of chess.moves({ verbose: true })) {
    if (move.piece !== "q" && move.piece !== "r") continue;
    if (Number(move.to[1]) !== homeRank(color)) continue;
    if (new Chess(move.after).isCheckmate()) return true;
  }
  return false;
}

/** A pawn stepping off its starting square right in front of its own king. */
export function isShieldPawn(move: Move): boolean {
  const mover = colorOf(move);
  if (move.piece !== "p" || move.captured) return false;
  const king = kingSquare(new Chess(move.before), mover);
  if (!king || Number(king[1]) !== homeRank(mover)) return false;
  // Only a king that has gone to a side, as after castling.
  if (!"abcgh".includes(king[0])) return false;
  const second = homeRank(mover) + (mover === "white" ? 1 : -1);
  return (
    Number(move.from[1]) === second &&
    Math.abs(FILES.indexOf(move.from[0]) - FILES.indexOf(king[0])) <= 1
  );
}

/** Did a queen or rook leave its own back rank with this move? */
export function leftBackRank(move: Move): boolean {
  const home = homeRank(colorOf(move));
  return (
    (move.piece === "q" || move.piece === "r") &&
    Number(move.from[1]) === home &&
    Number(move.to[1]) !== home
  );
}

/**
 * The enemy king still sits in the middle of its first rank and this pawn
 * capture opens the d- or e-file in front of it.
 */
export function opensCentre(move: Move): boolean {
  const enemy = other(colorOf(move));
  const king = kingSquare(new Chess(move.before), enemy);
  if (!king || Number(king[1]) !== homeRank(enemy) || !"de".includes(king[0])) return false;
  if (move.piece !== "p" || !move.captured) return false;
  return "de".includes(move.from[0]) || "de".includes(move.to[0]);
}
