// Deciding how good each move was, from the engine's numbers.
import { turnOf, type PlayedMove } from "@/lib/chess/game";
import type { MoveClass, MoveReport, PositionEval, Score } from "./types";
import { winningChancesFor } from "./winChance";

// Thresholds on the -1..+1 winning-chances scale, the same ones Lichess uses
// (lila, modules/tree/.../Advice.scala): giving away 0.1 is an inaccuracy,
// 0.2 a mistake, 0.3 a blunder.
const THRESHOLDS: readonly [number, MoveClass][] = [
  [0.3, "blunder"],
  [0.2, "mistake"],
  [0.1, "inaccuracy"],
];

/** The score of a position: the end result, or the engine's best line. */
export function positionScore(evaluation: PositionEval): Score | null {
  return evaluation.over ?? evaluation.lines[0]?.score ?? null;
}

/** A played move in engine notation: "e2e4", or "e7e8q" for a promotion. */
export function moveToUci(move: PlayedMove): string {
  const promotion = /=([QRBN])/.exec(move.san)?.[1].toLowerCase() ?? "";
  return move.from + move.to + promotion;
}

export function classifyMove(
  before: PositionEval,
  after: PositionEval,
  move: PlayedMove,
  fenBefore: string,
): MoveReport | null {
  const scoreBefore = positionScore(before);
  const scoreAfter = positionScore(after);
  if (!scoreBefore || !scoreAfter) return null;

  const mover = turnOf(fenBefore);
  const best = before.lines[0]?.pv[0];
  // Positive loss = the mover's chances got worse by playing this move.
  const loss = Math.max(
    0,
    winningChancesFor(scoreBefore, mover) - winningChancesFor(scoreAfter, mover),
  );

  let moveClass: MoveClass = "good";
  // Checkmate cannot be improved on, whichever mate the engine preferred.
  if ((best && best === moveToUci(move)) || move.san.endsWith("#")) moveClass = "best";
  else moveClass = THRESHOLDS.find(([limit]) => loss >= limit)?.[1] ?? "good";

  return { class: moveClass, loss, best };
}

/** One report per move of the game; null where an evaluation is missing. */
export function buildReports(
  fens: readonly string[],
  moves: readonly PlayedMove[],
  evals: readonly (PositionEval | undefined)[],
): (MoveReport | null)[] {
  return moves.map((move, index) => {
    const before = evals[index];
    const after = evals[index + 1];
    return before && after ? classifyMove(before, after, move, fens[index]) : null;
  });
}

export type ClassCounts = Record<MoveClass, number>;

/** How many moves of each kind White and Black played. */
export function countClasses(
  fens: readonly string[],
  reports: readonly (MoveReport | null)[],
): { white: ClassCounts; black: ClassCounts } {
  const empty = (): ClassCounts => ({ best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 });
  const counts = { white: empty(), black: empty() };
  reports.forEach((report, index) => {
    if (report) counts[turnOf(fens[index])][report.class] += 1;
  });
  return counts;
}
