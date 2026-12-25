// Rook and bishop endings: where the rook belongs (behind a passed pawn,
// cutting the king off, active rather than guarding) and the two bishop
// endings that are drawn against the look of the material (the wrong bishop
// for a rook pawn, bishops of opposite colours). As everywhere, the engine or
// the tablebase decides whether a move was wrong; these only give it a name.
import { Chess, type Move } from "chess.js";
import type { Color } from "@/lib/chess/game";
import { piecesOf, threatValue } from "./board";
import type { Verdict } from "./endgame";
import { isPassed, kingSquare } from "./pawnEndings";
import type { Phase } from "./phase";

const FILES = "abcdefgh";
const fileOf = (square: string): number => FILES.indexOf(square[0]);
const rankOf = (square: string): number => Number(square[1]);
const other = (color: Color): Color => (color === "white" ? "black" : "white");
/** 0 for a dark square, 1 for a light one. */
const shade = (square: string): number => (fileOf(square) + rankOf(square)) % 2;

type Grid = Map<string, { type: string; color: string }>;
function gridOf(fen: string): Grid {
  const grid: Grid = new Map();
  for (const row of new Chess(fen).board()) {
    for (const cell of row) if (cell) grid.set(cell.square, { type: cell.type, color: cell.color });
  }
  return grid;
}

/** Only kings, rooks and pawns, and `color` has a rook. */
export function rookEnding(fen: string, color: Color): boolean {
  const own = piecesOf(fen, color);
  const all = [...own, ...piecesOf(fen, other(color))];
  return own.some((item) => item.piece === "r") && all.every((item) => item.piece === "r" || item.piece === "p");
}

/** Squares the rook on `square` can go to, captures included. */
export function rookReach(fen: string, square: string): number {
  const grid = gridOf(fen);
  const rook = grid.get(square);
  if (!rook) return 0;
  let count = 0;
  for (const [df, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    let file = fileOf(square) + df;
    let rank = rankOf(square) + dr;
    while (file >= 0 && file <= 7 && rank >= 1 && rank <= 8) {
      const cell = grid.get(`${FILES[file]}${rank}`);
      if (cell) {
        if (cell.color !== rook.color) count += 1;
        break;
      }
      count += 1;
      file += df;
      rank += dr;
    }
  }
  return count;
}

/** The rook stands on the pawn's file, behind it, with nothing between. */
function behind(grid: Grid, rook: string, pawn: string, pawnColor: Color): boolean {
  if (rook[0] !== pawn[0]) return false;
  const isBehind = pawnColor === "white" ? rankOf(rook) < rankOf(pawn) : rankOf(rook) > rankOf(pawn);
  if (!isBehind) return false;
  const low = Math.min(rankOf(rook), rankOf(pawn));
  const high = Math.max(rankOf(rook), rankOf(pawn));
  for (let rank = low + 1; rank < high; rank += 1) if (grid.has(`${rook[0]}${rank}`)) return false;
  return true;
}

/** The passed pawn (of either side) that one of `color`'s rooks stands behind. */
export function rookBehindPasser(fen: string, color: Color): string | null {
  const grid = gridOf(fen);
  const rooks = piecesOf(fen, color).filter((item) => item.piece === "r");
  for (const side of [color, other(color)]) {
    for (const pawn of piecesOf(fen, side)) {
      if (pawn.piece !== "p" || !isPassed(fen, pawn.square, side)) continue;
      if (rooks.some((rook) => behind(grid, rook.square, pawn.square, side))) return pawn.square;
    }
  }
  return null;
}

export interface CutOff {
  /** The file the rook holds, as "f-file". Cuts along a rank are not judged. */
  line: string;
  /** The passed pawn the king is kept away from. */
  square: string;
}

/**
 * One of `color`'s rooks stands on the file next to the enemy king,
 * between that king and a passed pawn of `color`, and cannot be taken.
 */
export function cutsOff(fen: string, color: Color): CutOff | null {
  const foe = other(color);
  const king = kingSquare(fen, foe);
  for (const pawn of piecesOf(fen, color)) {
    if (pawn.piece !== "p" || !isPassed(fen, pawn.square, color)) continue;
    for (const rook of piecesOf(fen, color)) {
      if (rook.piece !== "r" || threatValue(fen, rook.square, foe) > 0) continue;
      const between = (a: number, x: number, b: number) => (a < x && x < b) || (b < x && x < a);
      const files = [fileOf(pawn.square), fileOf(rook.square), fileOf(king)];
      if (between(files[0], files[1], files[2]) && Math.abs(files[1] - files[2]) === 1) {
        return { line: `${rook.square[0]}-file`, square: pawn.square };
      }
    }
  }
  return null;
}

/** One bishop and rook pawns on one file whose corner the bishop cannot reach. */
export function wrongBishop(fen: string, color: Color): boolean {
  const own = piecesOf(fen, color);
  const bishops = own.filter((item) => item.piece === "b");
  const pawns = own.filter((item) => item.piece === "p");
  if (bishops.length !== 1 || pawns.length === 0 || own.length !== pawns.length + 1) return false;
  const file = pawns[0].square[0];
  if ((file !== "a" && file !== "h") || pawns.some((pawn) => pawn.square[0] !== file)) return false;
  const corner = `${file}${color === "white" ? 8 : 1}`;
  return shade(bishops[0].square) !== shade(corner);
}

/** Each side has one bishop and nothing else but pawns, on different colours. */
export function oppositeBishops(fen: string): boolean {
  const white = piecesOf(fen, "white").filter((item) => item.piece !== "p");
  const black = piecesOf(fen, "black").filter((item) => item.piece !== "p");
  if (white.length !== 1 || black.length !== 1) return false;
  if (white[0].piece !== "b" || black[0].piece !== "b") return false;
  return shade(white[0].square) !== shade(black[0].square);
}

const pawnCount = (fen: string, color: Color): number =>
  piecesOf(fen, color).filter((item) => item.piece === "p").length;

export type PieceEndingProblem =
  | { tag: "wrong-bishop" | "opposite-bishops" | "active-rook" }
  | { tag: "rook-behind-passer"; square: string }
  | { tag: "cut-off-king"; line: string; square: string };

export interface PieceEndingInput {
  played: Move;
  best: Move;
  reply: Move | null;
  mover: Color;
  phase?: Phase;
  verdict: Verdict | null;
}

/** The name of the rook or bishop ending rule this weak move ignored. */
export function pieceEndingProblem(input: PieceEndingInput): PieceEndingProblem | null {
  const { played, best, reply, mover, phase, verdict } = input;
  const before = played.before;
  const foe = other(mover);
  const end = reply?.captured ? reply.after : played.after;
  const lostWin = verdict?.before === "win" && verdict.after === "draw";

  if (lostWin && wrongBishop(end, mover) && !wrongBishop(before, mover)) return { tag: "wrong-bishop" };

  const traded = Boolean(played.captured || reply?.captured);
  if (
    traded &&
    (lostWin || verdict === null) &&
    oppositeBishops(end) &&
    !oppositeBishops(before) &&
    pawnCount(end, mover) > pawnCount(end, foe)
  ) {
    return { tag: "opposite-bishops" };
  }

  if (phase !== "endgame" || !rookEnding(before, mover) || best.piece !== "r") return null;

  const bestBehind = rookBehindPasser(best.after, mover);
  if (bestBehind && !rookBehindPasser(before, mover) && !rookBehindPasser(played.after, mover)) {
    return { tag: "rook-behind-passer", square: bestBehind };
  }

  const bestCut = cutsOff(best.after, mover);
  if (bestCut && !cutsOff(played.after, mover)) return { tag: "cut-off-king", ...bestCut };

  // The rook steps back to guard a pawn and loses half its squares, while
  // the engine's rook leaves that pawn to itself and stays active.
  if (played.piece === "r" && !played.captured && best.to !== played.to) {
    const reach = rookReach(played.after, played.to);
    const forward = mover === "white" ? rankOf(best.to) >= rankOf(best.from) : rankOf(best.to) <= rankOf(best.from);
    const position = new Chess(played.after);
    const engine = new Chess(best.after);
    const guards = piecesOf(played.after, mover).some(
      (item) =>
        item.piece === "p" &&
        position.attackers(item.square as never, mover[0] as never).includes(played.to as never) &&
        position.attackers(item.square as never, foe[0] as never).length > 0 &&
        !engine.attackers(item.square as never, mover[0] as never).includes(best.to as never),
    );
    if (
      guards &&
      forward &&
      reach * 2 <= rookReach(before, played.from) &&
      rookReach(best.after, best.to) > reach
    ) {
      return { tag: "active-rook" };
    }
  }
  return null;
}

export type PieceEndingFact = { kind: "rook-behind" } | { kind: "cut-off"; line: string };

/** Good rook-ending habits a move shows. */
export function pieceEndingFacts(played: Move, mover: Color, phase?: Phase): PieceEndingFact[] {
  if (phase !== "endgame" || played.piece !== "r" || played.san.endsWith("#")) return [];
  if (!rookEnding(played.after, mover)) return [];
  if (threatValue(played.after, played.to, other(mover)) > 0) return [];
  const facts: PieceEndingFact[] = [];
  if (rookBehindPasser(played.after, mover) && !rookBehindPasser(played.before, mover)) {
    facts.push({ kind: "rook-behind" });
  }
  const cut = cutsOff(played.after, mover);
  if (cut && !cutsOff(played.before, mover)) facts.push({ kind: "cut-off", line: cut.line });
  return facts;
}
