// Defenders and threats: shapes that need more than one move to see.
// A defender is taken first, a defender has two jobs, a "defender" is
// pinned, a capture can wait, and the ways to answer an attack.
// As in ./tactics.ts this is geometry only; ./explainMove.ts decides, from
// the engine's line, whether a shape is worth mentioning.
import { Chess, type Move, type Square } from "chess.js";
import type { Color } from "@/lib/chess/game";
import {
  VALUES,
  exchangeValue,
  other,
  piecesOf,
  threatValue,
  type PieceAt,
  type PieceType,
} from "./board";
import { TACTIC_TAGS, pinnedToKing, type Tactic } from "./tactics";

export type LineShape =
  /** The first move takes the piece that was guarding `target`. */
  | { kind: "remove-defender"; defender: PieceAt; target: PieceAt }
  /** `defender` guards two things; taking `first` drags it away from `second`. */
  | { kind: "overloaded"; defender: PieceAt; first: PieceAt; second: PieceAt };

/** Anything with a name: a one-move tactic or a shape spread over a line. */
export type Shape = Tactic | LineShape;
export type ShapeTag =
  | (typeof TACTIC_TAGS)[keyof typeof TACTIC_TAGS]
  | "attack-pinned"
  | "remove-defender"
  | "overloaded";

export function tagOf(shape: Shape): ShapeTag {
  if (shape.kind === "remove-defender" || shape.kind === "overloaded") return shape.kind;
  // A trapped piece that is trapped because it is pinned has its own lesson.
  if (shape.kind === "trapped" && shape.pinned) return "attack-pinned";
  return TACTIC_TAGS[shape.kind];
}

const short = (color: Color) => (color === "white" ? "w" : "b");
const colorOf = (move: Move): Color => (move.color === "w" ? "white" : "black");

function play(chess: Chess, uci: string | undefined): Move | null {
  if (!uci) return null;
  try {
    return chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  } catch {
    return null;
  }
}

/**
 * Looks at the first three moves of a line (ours, theirs, ours) for a
 * capture that only works because of the capture before it.
 */
export function lineShape(fen: string, uciMoves: readonly string[]): LineShape | null {
  const start = new Chess(fen);
  const chess = new Chess(fen);
  const first = play(chess, uciMoves[0]);
  const answer = play(chess, uciMoves[1]);
  const second = play(chess, uciMoves[2]);
  if (!first?.captured || !answer || !second?.captured) return null;
  if (second.to === first.to || answer.from === second.to) return null;

  const enemy = short(other(colorOf(first)));
  // The second capture must be something that could not be won at the start.
  const prize = start.get(second.to as Square);
  if (!prize || prize.color !== enemy || exchangeValue(fen, second.to) > 0) return null;
  const target: PieceAt = { piece: prize.type, square: second.to };
  const guards = start.attackers(second.to as Square, enemy);

  if (guards.includes(first.to as Square)) {
    return {
      kind: "remove-defender",
      defender: { piece: first.captured, square: first.to },
      target,
    };
  }
  if (answer.to === first.to && answer.captured && guards.includes(answer.from as Square)) {
    return {
      kind: "overloaded",
      defender: { piece: answer.piece, square: answer.from },
      first: { piece: first.captured, square: first.to },
      second: target,
    };
  }
  return null;
}

/**
 * After `capture`, is there a piece that looks like it guards the square
 * but cannot take back because it is pinned to its king?
 */
export function pinnedGuard(capture: Move): PieceType | null {
  const after = new Chess(capture.after);
  const side = after.turn();
  const canTakeBack = new Set(
    after
      .moves({ verbose: true })
      .filter((move) => move.to === capture.to)
      .map((move) => move.from),
  );
  for (const square of after.attackers(capture.to as Square, side)) {
    const piece = after.get(square);
    if (!piece || piece.type === "k" || canTakeBack.has(square)) continue;
    if (pinnedToKing(after, square)) return piece.type;
  }
  return null;
}

/** Does `mover` capture on `square` at its second or third move of the line? */
export function takesLater(fen: string, uciMoves: readonly string[], square: string): boolean {
  const chess = new Chess(fen);
  for (let index = 0; index < 5; index += 1) {
    const move = play(chess, uciMoves[index]);
    if (!move) return false;
    if (index >= 2 && index % 2 === 0 && move.captured && move.to === square) return true;
  }
  return false;
}

/** The four ways to answer an attack on a piece. */
export type Way = "run" | "defend" | "capture" | "block";

/** The most valuable piece of `mover` that can be won right now. */
export function threatened(fen: string, mover: Color): PieceAt | null {
  const inDanger = piecesOf(fen, mover)
    .filter((piece) => threatValue(fen, piece.square, other(mover)) > 0)
    .sort((a, b) => VALUES[b.piece] - VALUES[a.piece]);
  return inDanger[0] ?? null;
}

/** How `move` answers the attack on `target`; null when it does not. */
export function wayOf(move: Move, target: PieceAt): Way | null {
  const mover = colorOf(move);
  const enemy = short(other(mover));
  const now = move.from === target.square ? move.to : target.square;
  if (threatValue(move.after, now, other(mover)) > 0) return null;

  const before = new Chess(move.before).attackers(target.square as Square, enemy);
  if (move.captured && before.includes(move.to as Square)) return "capture";
  if (move.from === target.square) return "run";
  const after = new Chess(move.after).attackers(target.square as Square, enemy);
  return after.length < before.length ? "block" : "defend";
}
