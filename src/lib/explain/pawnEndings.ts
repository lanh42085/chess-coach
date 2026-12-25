// King and pawn endings: the rules of thumb a player can check at the board
// (the square of the pawn, key squares, the opposition), and two habits for
// every endgame (push passed pawns, bring the king out). The engine or the
// tablebase decides whether a move was wrong; these only give it a name.
import { Chess, type Move } from "chess.js";
import type { Color } from "@/lib/chess/game";
import { piecesOf, threatValue } from "./board";
import type { Verdict } from "./endgame";
import type { Phase } from "./phase";

const FILES = "abcdefgh";
interface Point {
  file: number;
  rank: number;
}
const at = (square: string): Point => ({ file: FILES.indexOf(square[0]), rank: Number(square[1]) });
const name = (point: Point): string => `${FILES[point.file]}${point.rank}`;
const other = (color: Color): Color => (color === "white" ? "black" : "white");
/** A rank counted from the player's own side: 2 is where the pawns start. */
const fromHome = (rank: number, color: Color): number => (color === "white" ? rank : 9 - rank);
/** King moves needed to go from one square to another on an empty board. */
const kingSteps = (a: Point, b: Point): number =>
  Math.max(Math.abs(a.file - b.file), Math.abs(a.rank - b.rank));

export function kingSquare(fen: string, color: Color): string {
  for (const row of new Chess(fen).board()) {
    for (const cell of row) {
      if (cell && cell.type === "k" && cell.color === color[0]) return cell.square;
    }
  }
  throw new Error("a position without a king");
}

/** Nothing on the board but kings and pawns. */
export function pawnsOnly(fen: string): boolean {
  return [...piecesOf(fen, "white"), ...piecesOf(fen, "black")].every((item) => item.piece === "p");
}

export function hasQueens(fen: string): boolean {
  return [...piecesOf(fen, "white"), ...piecesOf(fen, "black")].some((item) => item.piece === "q");
}

/** No enemy pawn in front of it on its own file or the files next to it. */
export function isPassed(fen: string, square: string, color: Color): boolean {
  const pawn = at(square);
  return !piecesOf(fen, other(color)).some((enemy) => {
    if (enemy.piece !== "p") return false;
    const point = at(enemy.square);
    const ahead = color === "white" ? point.rank > pawn.rank : point.rank < pawn.rank;
    return ahead && Math.abs(point.file - pawn.file) <= 1;
  });
}

/**
 * The rule of the square: can the other king catch this pawn if it simply
 * runs? Counts only the two of them, so it is used in pawn endings alone.
 */
export function catches(fen: string, pawnSquare: string, pawnColor: Color): boolean {
  const pawn = at(pawnSquare);
  const home = fromHome(pawn.rank, pawnColor);
  // From its starting square the pawn may take two steps at once.
  const pawnMoves = 8 - home - (home === 2 ? 1 : 0);
  const goal = { file: pawn.file, rank: pawnColor === "white" ? 8 : 1 };
  const king = at(kingSquare(fen, other(pawnColor)));
  const kingFirst = fen.split(" ")[1] !== pawnColor[0];
  return kingSteps(king, goal) <= pawnMoves + (kingFirst ? 1 : 0);
}

/**
 * The key squares of a lone pawn: when its king stands on one, the pawn
 * promotes whoever is to move. A rook pawn has none worth teaching here.
 */
export function keySquares(pawnSquare: string, color: Color): string[] {
  const pawn = at(pawnSquare);
  if (pawn.file === 0 || pawn.file === 7) return [];
  const home = fromHome(pawn.rank, color);
  const ahead = home <= 4 ? [2] : [1, 2];
  const squares: string[] = [];
  for (const step of ahead) {
    const rank = color === "white" ? pawn.rank + step : pawn.rank - step;
    if (rank < 1 || rank > 8) continue;
    for (const file of [pawn.file - 1, pawn.file, pawn.file + 1]) {
      if (file >= 0 && file <= 7) squares.push(name({ file, rank }));
    }
  }
  return squares;
}

/** The kings face each other with one square between, on a file or a rank. */
export function inOpposition(fen: string): boolean {
  const white = at(kingSquare(fen, "white"));
  const black = at(kingSquare(fen, "black"));
  const files = Math.abs(white.file - black.file);
  const ranks = Math.abs(white.rank - black.rank);
  return (files === 0 && ranks === 2) || (ranks === 0 && files === 2);
}

/** How far a square is from the four centre squares; 0 is in the centre. */
export function centreSteps(square: string): number {
  const { file, rank } = at(square);
  return Math.min(Math.abs(file - 3), Math.abs(file - 4)) + Math.min(Math.abs(rank - 4), Math.abs(rank - 5));
}

const onRookFile = (square: string): boolean => square[0] === "a" || square[0] === "h";

export type PawnEndingProblem =
  | { tag: "king-before-pawn" | "opposition" | "passive-king" }
  | { tag: "key-squares"; square: string }
  /** left: the king stepped out of the square; unused: the pawn could simply run. */
  | { tag: "pawn-square"; side: "left" | "unused"; square: string }
  | { tag: "rook-pawn-draw"; side: "attacker" | "defender" }
  /** push: a passed pawn could advance; block: theirs should be stopped. */
  | { tag: "passed-pawn"; side: "push" | "block"; square: string };

export interface PawnEndingInput {
  played: Move;
  best: Move;
  /** The opponent's expected answer to the played move, if known. */
  reply: Move | null;
  mover: Color;
  phase?: Phase;
  verdict: Verdict | null;
}

/** The name of the endgame rule the engine's move followed and ours did not. */
export function pawnEndingProblem(input: PawnEndingInput): PawnEndingProblem | null {
  const { played, best, reply, mover, phase, verdict } = input;
  const before = played.before;
  const foe = other(mover);
  const own = piecesOf(before, mover);
  const theirs = piecesOf(before, foe);
  const bare = pawnsOnly(before);
  const kingMoved = played.piece === "k";

  // One pawn against a bare king: the king leads, and it aims for a key square.
  if (bare && own.length === 1 && theirs.length === 0 && best.piece === "k") {
    const pawn = own[0].square;
    const king = at(kingSquare(before, mover));
    const behind = fromHome(king.rank, mover) <= fromHome(at(pawn).rank, mover);
    if (played.piece === "p" && behind) return { tag: "king-before-pawn" };
    const keys = keySquares(pawn, mover);
    if (keys.includes(best.to) && !keys.includes(kingSquare(played.after, mover))) {
      return { tag: "key-squares", square: best.to };
    }
  }

  if (bare && best.piece === "k" && inOpposition(best.after) && !inOpposition(played.after)) {
    return { tag: "opposition" };
  }

  if (bare) {
    // Our king could have stayed inside the square of their passed pawn.
    for (const enemy of theirs) {
      if (!kingMoved || best.piece !== "k" || !isPassed(before, enemy.square, foe)) continue;
      if (
        catches(before, enemy.square, foe) &&
        !catches(played.after, enemy.square, foe) &&
        catches(best.after, enemy.square, foe)
      ) {
        return { tag: "pawn-square", side: "left", square: enemy.square };
      }
    }
    // Their king is outside the square of ours: it only had to run.
    if (
      best.piece === "p" &&
      played.from !== best.from &&
      isPassed(before, best.from, mover) &&
      !catches(before, best.from, mover)
    ) {
      return { tag: "pawn-square", side: "unused", square: best.from };
    }
  }

  // Trading down to a rook pawn, or not running to its corner. Only said
  // when the tablebase confirms the result changed.
  if (verdict?.before === "win" && verdict.after === "draw") {
    const end = reply?.captured ? reply.after : played.after;
    const left = piecesOf(end, mover);
    const onlyRookPawns = (pieces: typeof left) =>
      pieces.length > 0 && pieces.every((item) => item.piece === "p" && onRookFile(item.square));
    if (onlyRookPawns(left) && !onlyRookPawns(own)) return { tag: "rook-pawn-draw", side: "attacker" };
  }
  if (verdict?.before === "draw" && verdict.after === "loss" && kingMoved && best.piece === "k") {
    const rookPawn = theirs.length > 0 && theirs.every((item) => item.piece === "p" && onRookFile(item.square));
    if (rookPawn) {
      // The defender is safe once it reaches the corner or the bishop-file
      // square next to it, so measure the way to that nearer square.
      const edge = at(theirs[0].square).file;
      const refuge = { file: edge === 0 ? 2 : 5, rank: foe === "white" ? 8 : 1 };
      if (kingSteps(at(best.to), refuge) < kingSteps(at(played.to), refuge)) {
        return { tag: "rook-pawn-draw", side: "defender" };
      }
    }
  }

  if (phase !== "endgame") return null;

  if (
    best.piece === "p" &&
    !best.captured &&
    played.from !== best.from &&
    isPassed(before, best.from, mover) &&
    threatValue(best.after, best.to, foe) === 0
  ) {
    return { tag: "passed-pawn", side: "push", square: best.from };
  }
  for (const enemy of theirs) {
    if (enemy.piece !== "p" || !isPassed(before, enemy.square, foe)) continue;
    const pawn = at(enemy.square);
    if (fromHome(pawn.rank, foe) < 5) continue;
    const front = name({ file: pawn.file, rank: foe === "white" ? pawn.rank + 1 : pawn.rank - 1 });
    if (best.to === front && played.to !== front) {
      return { tag: "passed-pawn", side: "block", square: enemy.square };
    }
  }

  const king = kingSquare(before, mover);
  if (
    !hasQueens(before) &&
    best.piece === "k" &&
    !kingMoved &&
    fromHome(at(king).rank, mover) <= 2 &&
    centreSteps(best.to) < centreSteps(best.from)
  ) {
    return { tag: "passive-king" };
  }
  return null;
}

export type EndgameFact =
  | { kind: "king-centre" }
  | { kind: "passed-push" }
  | { kind: "passed-made" }
  | { kind: "opposition" };

/** Good endgame habits a move shows, whoever played it. */
export function endgameFacts(played: Move, mover: Color, phase?: Phase): EndgameFact[] {
  const facts: EndgameFact[] = [];
  if (played.san.endsWith("#")) return facts;
  if (played.piece === "p" && !played.promotion && phase !== "opening" && phase !== undefined) {
    if (isPassed(played.after, played.to, mover)) {
      facts.push({ kind: isPassed(played.before, played.from, mover) ? "passed-push" : "passed-made" });
    }
  }
  if (played.piece === "k" && pawnsOnly(played.after) && inOpposition(played.after)) {
    facts.push({ kind: "opposition" });
  } else if (
    played.piece === "k" &&
    phase === "endgame" &&
    !played.captured &&
    !hasQueens(played.after) &&
    centreSteps(played.to) < centreSteps(played.from)
  ) {
    facts.push({ kind: "king-centre" });
  }
  return facts;
}
