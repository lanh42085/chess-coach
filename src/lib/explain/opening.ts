// What a move does for the opening: getting pieces out, the centre, the
// king's safety. The rules checked here are listed in
// content/explanation-principles.md (section "Khai cuộc").
import { Chess, type Move } from "chess.js";
import type { Color, PlayedMove } from "@/lib/chess/game";
import { other, piecesOf, threatValue, type PieceType } from "./board";

/** Something a move does for the opening. */
export type OpeningFact =
  | { kind: "castles" }
  | { kind: "develops"; piece: PieceType }
  | { kind: "centre" }
  | { kind: "opens"; piece: PieceType };

/** An opening rule the move breaks. Only looked for when the engine dislikes the move. */
export type OpeningProblem =
  | { tag: "lost-castling" }
  | { tag: "early-queen"; home: number }
  | { tag: "same-piece-twice"; piece: PieceType; home: number }
  | { tag: "late-castling" }
  | { tag: "opening-development"; mine: number; theirs: number }
  | { tag: "opening-center" };

const CENTRE = ["d4", "e4", "d5", "e5"];
const HOME: Record<Color, Record<string, PieceType>> = {
  white: { b1: "n", g1: "n", c1: "b", f1: "b" },
  black: { b8: "n", g8: "n", c8: "b", f8: "b" },
};
/** The queen should wait at least this long. */
const EARLY_QUEEN_MOVES = 8;
/** By now the king should have castled if the centre is opening up. */
const LATE_CASTLING_MOVE = 12;
/** From this move on, having nothing in the centre is worth a remark. */
const CENTRE_BY_MOVE = 6;

const moveNumber = (fen: string) => Number(fen.split(" ")[5]) || 1;

/** Knights and bishops still on the squares they started on. */
export function minorsAtHome(fen: string, color: Color): number {
  return piecesOf(fen, color).filter((piece) => HOME[color][piece.square] === piece.piece).length;
}

/** Knights and bishops that have left their starting squares. */
export function minorsOut(fen: string, color: Color): number {
  const minors = piecesOf(fen, color).filter((piece) => piece.piece === "n" || piece.piece === "b");
  return minors.length - minorsAtHome(fen, color);
}

/** May `color` still castle on at least one side? */
export function canStillCastle(fen: string, color: Color): boolean {
  const rights = fen.split(" ")[2];
  return color === "white" ? /[KQ]/.test(rights) : /[kq]/.test(rights);
}

function centrePawns(fen: string, color: Color): number {
  return piecesOf(fen, color).filter(
    (piece) => piece.piece === "p" && CENTRE.includes(piece.square),
  ).length;
}

/** How many squares the piece on `square` could go to if it were its side's turn. */
function mobility(fen: string, square: string, color: Color): number {
  const fields = fen.split(" ");
  fields[1] = color === "white" ? "w" : "b";
  fields[3] = "-";
  try {
    return new Chess(fields.join(" ")).moves({ square: square as never, verbose: true }).length;
  } catch {
    return 0; // the other king would be in check: not worth a remark
  }
}

export function openingFacts(fenBefore: string, move: PlayedMove, played: Move, mover: Color): OpeningFact[] {
  const facts: OpeningFact[] = [];
  if (played.flags.includes("k") || played.flags.includes("q")) {
    facts.push({ kind: "castles" });
    return facts;
  }
  if (HOME[mover][move.from] === played.piece) facts.push({ kind: "develops", piece: played.piece });
  if (played.piece === "p") {
    if (CENTRE.includes(move.to)) facts.push({ kind: "centre" });
    // A pawn move that lets a bishop or the queen out for the first time.
    const queenHome = mover === "white" ? "d1" : "d8";
    const waiting = piecesOf(fenBefore, mover).filter(
      (piece) =>
        (HOME[mover][piece.square] === "b" && piece.piece === "b") ||
        (piece.square === queenHome && piece.piece === "q"),
    );
    const freed = waiting.find(
      (piece) =>
        mobility(fenBefore, piece.square, mover) === 0 &&
        mobility(move.fen, piece.square, mover) > 0,
    );
    // The bishop is the one worth naming; the queen only when no bishop is freed.
    const bishop = waiting.find(
      (piece) =>
        piece.piece === "b" &&
        mobility(fenBefore, piece.square, mover) === 0 &&
        mobility(move.fen, piece.square, mover) > 0,
    );
    const named = bishop ?? freed;
    if (named) facts.push({ kind: "opens", piece: named.piece });
  }
  return facts;
}

interface ProblemInput {
  fenBefore: string;
  move: PlayedMove;
  played: Move;
  mover: Color;
  /** The moves of the game before this one, oldest first. */
  history: readonly PlayedMove[];
  /** True while the game is still in its opening phase. */
  inOpening: boolean;
}

export function openingProblem(input: ProblemInput): OpeningProblem | null {
  const { fenBefore, move, played, mover, history, inOpening } = input;
  const opponent = other(mover);
  const number = moveNumber(fenBefore);
  const castled = played.flags.includes("k") || played.flags.includes("q");
  const inCheck = new Chess(fenBefore).isCheck();
  const home = minorsAtHome(move.fen, mover);

  // Giving up the right to castle without being forced to.
  if (
    !castled &&
    !inCheck &&
    !played.captured &&
    canStillCastle(fenBefore, mover) &&
    !canStillCastle(move.fen, mover)
  ) {
    return { tag: "lost-castling" };
  }

  // The king is still in the middle, castling was possible, and a centre file is open.
  if (!castled && !inCheck && number >= LATE_CASTLING_MOVE && canStillCastle(fenBefore, mover)) {
    const couldCastle = new Chess(fenBefore).moves().some((san) => san.startsWith("O-O"));
    const ownPawnFiles = new Set(
      piecesOf(fenBefore, mover).filter((piece) => piece.piece === "p").map((piece) => piece.square[0]),
    );
    if (couldCastle && (!ownPawnFiles.has("d") || !ownPawnFiles.has("e"))) {
      return { tag: "late-castling" };
    }
  }

  if (!inOpening) return null;

  const quiet = !played.captured && threatValue(fenBefore, move.from, opponent) === 0;

  if (played.piece === "q" && quiet && number <= EARLY_QUEEN_MOVES && home >= 2) {
    return { tag: "early-queen", home };
  }

  // The same piece again, while others have not moved yet.
  const mine = history.filter((_, index) => (history.length - index) % 2 === 0);
  const movedBefore = mine.some((earlier) => earlier.to === move.from);
  if (
    movedBefore &&
    quiet &&
    !castled &&
    played.piece !== "p" &&
    played.piece !== "k" &&
    played.piece !== "q" &&
    home >= 2
  ) {
    return { tag: "same-piece-twice", piece: played.piece, home };
  }

  const developing = HOME[mover][move.from] === played.piece || castled;
  const out = minorsOut(move.fen, mover);
  const theirs = minorsOut(move.fen, opponent);
  if (!developing && home >= 2 && theirs - out >= 2) {
    return { tag: "opening-development", mine: out, theirs };
  }

  const centreMove = played.piece === "p" && CENTRE.includes(move.to);
  if (
    !centreMove &&
    number >= CENTRE_BY_MOVE &&
    centrePawns(move.fen, mover) === 0 &&
    centrePawns(move.fen, opponent) > 0
  ) {
    return { tag: "opening-center" };
  }
  return null;
}
