// Names the basic tactical shapes a move creates: fork, pin, skewer,
// discovered attack and trapped piece. This file only looks at the geometry
// of the board; whether the shape really wins something is decided by the
// engine's line in ./explainMove.ts.
import { Chess, type Move, type Square } from "chess.js";
import type { Color } from "@/lib/chess/game";
import {
  VALUES,
  countAttackers,
  exchangeValue,
  other,
  threatValue,
  type PieceAt,
  type PieceType,
} from "./board";

export type Tactic =
  /** One piece attacks two or more targets at once. */
  | { kind: "fork"; by: PieceType; targets: PieceAt[] }
  /** `pinned` cannot move without exposing the more valuable `behind`. */
  | { kind: "pin"; by: PieceType; pinned: PieceAt; behind: PieceAt }
  /** `front` must move away and `behind` is then taken. */
  | { kind: "skewer"; by: PieceType; front: PieceAt; behind: PieceAt }
  /** The moved piece stepped off a line and `by`, behind it, now attacks. */
  | { kind: "discovered"; by: PieceType; target: PieceAt }
  /** An attacked piece with no safe square to go to. */
  /** `pinned`: it cannot run because it is pinned to its king. */
  | { kind: "trapped"; piece: PieceAt; pinned: boolean };

/** The lesson tag of each shape, as in content/explanation-principles.md. */
export const TACTIC_TAGS = {
  fork: "fork",
  pin: "pin",
  skewer: "skewer",
  discovered: "discovered-attack",
  trapped: "trapped-piece",
} as const;
export type TacticTag = (typeof TACTIC_TAGS)[keyof typeof TACTIC_TAGS];

type Step = readonly [number, number];
const DIAGONAL: readonly Step[] = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const STRAIGHT: readonly Step[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ALL: readonly Step[] = [...DIAGONAL, ...STRAIGHT];
const FILES = "abcdefgh";
/** Pawns are too small to be the point of a tactic. */
const MIN_TARGET = 3;

const short = (color: Color) => (color === "white" ? "w" : "b");

/** The directions a long-range piece moves in; empty for the others. */
function stepsOf(piece: PieceType): readonly Step[] {
  if (piece === "b") return DIAGONAL;
  if (piece === "r") return STRAIGHT;
  if (piece === "q") return ALL;
  return [];
}

interface Found {
  square: string;
  piece: PieceType;
  color: "w" | "b";
}

/** Every piece met when walking from `from` in one direction, nearest first. */
function ray(chess: Chess, from: string, [df, dr]: Step): Found[] {
  const found: Found[] = [];
  let file = FILES.indexOf(from[0]) + df;
  let rank = Number(from[1]) - 1 + dr;
  while (file >= 0 && file < 8 && rank >= 0 && rank < 8) {
    const square = `${FILES[file]}${rank + 1}`;
    const piece = chess.get(square as Square);
    if (piece) found.push({ square, piece: piece.type, color: piece.color });
    file += df;
    rank += dr;
  }
  return found;
}

const at = (found: Found): PieceAt => ({ piece: found.piece, square: found.square });

/** Worth attacking with a piece of value `worth`: it is dearer, or nothing guards it. */
function isTarget(fen: string, found: Found, owner: Color, worth: number): boolean {
  if (found.piece === "k") return true;
  if (VALUES[found.piece] < MIN_TARGET) return false;
  return VALUES[found.piece] > worth || countAttackers(fen, found.square, owner) === 0;
}

function findFork(after: Chess, move: Move, mover: Color): Tactic | null {
  const by = move.promotion ?? move.piece;
  // A king cannot be traded, so it only "wins" what nothing defends.
  const worth = by === "k" ? 100 : VALUES[by];
  const enemy = short(other(mover));
  const targets: PieceAt[] = [];
  for (const row of after.board()) {
    for (const cell of row) {
      if (!cell || cell.color !== enemy) continue;
      if (!after.attackers(cell.square, short(mover)).includes(move.to)) continue;
      const found = { square: cell.square, piece: cell.type, color: cell.color };
      if (isTarget(move.after, found, other(mover), worth)) targets.push(at(found));
    }
  }
  if (targets.length < 2) return null;
  const rank = (target: PieceAt) => (target.piece === "k" ? 100 : VALUES[target.piece]);
  targets.sort((a, b) => rank(b) - rank(a));
  return { kind: "fork", by, targets };
}

function findLine(after: Chess, move: Move, mover: Color): Tactic | null {
  const by = move.promotion ?? move.piece;
  const enemy = short(other(mover));
  const opponent = other(mover);
  const fen = move.after;
  const df = FILES.indexOf(move.to[0]) - FILES.indexOf(move.from[0]);
  const dr = Number(move.to[1]) - Number(move.from[1]);

  for (const step of stepsOf(by)) {
    // Sliding along the same line does not create anything new on it.
    if (df * step[1] === dr * step[0]) continue;
    const [front, behind] = ray(after, move.to, step);
    if (!front || !behind || front.color !== enemy || behind.color !== enemy) continue;
    const hitsBack = after.attackers(move.to as Square, enemy).includes(front.square as Square);

    if (front.piece === "k") {
      // A check through the king onto the piece behind it.
      if (isTarget(fen, behind, opponent, VALUES[by]) && behind.piece !== "k") {
        return { kind: "skewer", by, front: at(front), behind: at(behind) };
      }
      continue;
    }
    if (front.piece === "p") continue;
    const frontDearer = behind.piece !== "k" && VALUES[front.piece] > VALUES[behind.piece];
    const behindDearer = behind.piece === "k" || VALUES[behind.piece] > VALUES[front.piece];

    if (behindDearer && !hitsBack && isTarget(fen, behind, opponent, VALUES[by])) {
      return { kind: "pin", by, pinned: at(front), behind: at(behind) };
    }
    if (
      frontDearer &&
      VALUES[front.piece] > VALUES[by] &&
      isTarget(fen, behind, opponent, VALUES[by])
    ) {
      return { kind: "skewer", by, front: at(front), behind: at(behind) };
    }
  }
  return null;
}

function findDiscovered(after: Chess, move: Move, mover: Color): Tactic | null {
  if (move.flags.includes("k") || move.flags.includes("q")) return null;
  const mine = short(mover);
  for (const step of ALL) {
    const back = ray(after, move.from, step)[0];
    if (!back || back.color !== mine || back.square === move.to) continue;
    // The piece behind must be one that moves along this line.
    if (!stepsOf(back.piece).some(([f, r]) => f === -step[0] && r === -step[1])) continue;
    const target = ray(after, move.from, [-step[0], -step[1]])[0];
    if (!target || target.color === mine) continue;
    if (isTarget(move.after, target, other(mover), VALUES[back.piece])) {
      return { kind: "discovered", by: back.piece, target: at(target) };
    }
  }
  return null;
}

/** Is the piece on `square` standing between its own king and an enemy long-range piece? */
export function pinnedToKing(chess: Chess, square: string): boolean {
  const piece = chess.get(square as Square);
  if (!piece || piece.type === "k") return false;
  let king: string | null = null;
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell && cell.type === "k" && cell.color === piece.color) king = cell.square;
    }
  }
  if (!king) return false;
  for (const step of ALL) {
    const [first, second] = ray(chess, king, step);
    if (!first || !second || first.square !== square || second.color === piece.color) continue;
    if (stepsOf(second.piece).some(([f, r]) => f === step[0] && r === step[1])) return true;
  }
  return false;
}

function findTrapped(after: Chess, move: Move, mover: Color): Tactic | null {
  // In check the opponent has other worries; that case is not judged here.
  if (after.isCheck()) return null;
  const enemy = short(other(mover));
  const candidates: Found[] = [];
  for (const row of after.board()) {
    for (const cell of row) {
      if (cell && cell.color === enemy && cell.type !== "k" && VALUES[cell.type] >= MIN_TARGET) {
        candidates.push({ square: cell.square, piece: cell.type, color: cell.color });
      }
    }
  }
  candidates.sort((a, b) => VALUES[b.piece] - VALUES[a.piece]);

  for (const piece of candidates) {
    // It can be won now, could not be won before, and defending it is no
    // answer because something cheaper attacks it.
    if (threatValue(move.after, piece.square, mover) <= 0) continue;
    if (exchangeValue(move.before, piece.square) > 0) continue;
    // ...and that cheaper attacker cannot simply be taken first.
    const cheaper = after
      .attackers(piece.square as Square, short(mover))
      .some(
        (square) =>
          VALUES[after.get(square)!.type] < VALUES[piece.piece] &&
          threatValue(move.after, square, other(mover)) === 0,
      );
    if (!cheaper) continue;

    const escapes = after.moves({ verbose: true, square: piece.square as Square });
    const noWayOut = escapes.every((escape) => {
      const gain = escape.captured ? VALUES[escape.captured] : 0;
      return exchangeValue(escape.after, escape.to) - gain > 0;
    });
    if (noWayOut) {
      return { kind: "trapped", piece: at(piece), pinned: pinnedToKing(after, piece.square) };
    }
  }
  return null;
}

/**
 * The tactical shapes this move creates for the side that played it, most
 * forcing first. A shape is only reported when the piece making it cannot
 * simply be taken.
 */
export function tacticsOf(move: Move): Tactic[] {
  const mover: Color = move.color === "w" ? "white" : "black";
  const after = new Chess(move.after);
  if (after.isCheckmate()) return [];
  const tactics: Tactic[] = [];
  const safe = threatValue(move.after, move.to, other(mover)) === 0;

  if (safe) {
    const fork = findFork(after, move, mover);
    if (fork) tactics.push(fork);
  }
  const discovered = findDiscovered(after, move, mover);
  if (discovered) tactics.push(discovered);
  if (safe) {
    const line = findLine(after, move, mover);
    if (line) tactics.push(line);
  }
  const trapped = findTrapped(after, move, mover);
  if (trapped) tactics.push(trapped);
  return tactics;
}

/** The squares of the enemy pieces a tactic is aimed at. */
export function targetSquares(tactic: Tactic): string[] {
  switch (tactic.kind) {
    case "fork":
      return tactic.targets.map((target) => target.square);
    case "pin":
      return [tactic.pinned.square, tactic.behind.square];
    case "skewer":
      return [tactic.front.square, tactic.behind.square];
    case "discovered":
      return [tactic.target.square];
    case "trapped":
      return [tactic.piece.square];
  }
}
