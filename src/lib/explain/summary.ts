// The end-of-game summary: where each side went wrong, which moves cost the
// most, and which lessons came up. Pure counting over what the review has
// already worked out for every move; no engine and no language model.
import { countClasses, type ClassCounts } from "@/lib/analysis/classify";
import type { MoveClass, MoveReport } from "@/lib/analysis/types";
import { turnOf, type Color } from "@/lib/chess/game";
import type { LessonTag } from "./explainMove";
import type { Phase } from "./phase";

/** One inaccuracy, mistake or blunder of the game. */
export interface WeakMove {
  /** Which move of the game: 1 is the first move played. */
  ply: number;
  class: MoveClass;
  /** How much of the mover's winning chances it gave away. */
  loss: number;
  phase: Phase;
  /** The lesson our rules attached to it; null when they found none. */
  tag: LessonTag | null;
}

/** A lesson and the moves of one side that it applies to. */
export interface Theme {
  tag: LessonTag;
  moves: WeakMove[];
}

export interface SideSummary {
  counts: ClassCounts;
  /** Every weak move, in game order. */
  weak: WeakMove[];
  /** How many weak moves fell in each part of the game. */
  byPhase: Record<Phase, number>;
  /** The few moves that cost the most, costliest first. */
  key: WeakMove[];
  /** Lessons, the most frequent (then the most costly) first. */
  themes: Theme[];
  /** Weak moves our rules could not attach a lesson to. */
  unexplained: number;
}

export type GameSummary = Record<Color, SideSummary>;

const WEAK: ReadonlySet<MoveClass> = new Set(["inaccuracy", "mistake", "blunder"]);
export const KEY_MOMENTS = 3;

const totalLoss = (moves: readonly WeakMove[]) => moves.reduce((sum, move) => sum + move.loss, 0);

/**
 * `reports[i]`, `phases[i]` and `tags[i]` all describe move i of the game
 * (0-based); `fens[i]` is the position that move was played from.
 */
export function summarizeGame(
  fens: readonly string[],
  reports: readonly (MoveReport | null)[],
  phases: readonly Phase[],
  tags: readonly (LessonTag | null)[],
): GameSummary {
  const counts = countClasses(fens, reports);
  const side = (color: Color): SideSummary => {
    const weak: WeakMove[] = [];
    reports.forEach((report, index) => {
      if (!report || !WEAK.has(report.class) || turnOf(fens[index]) !== color) return;
      weak.push({
        ply: index + 1,
        class: report.class,
        loss: report.loss,
        phase: phases[index] ?? "middlegame",
        tag: tags[index] ?? null,
      });
    });

    const byPhase: Record<Phase, number> = { opening: 0, middlegame: 0, endgame: 0 };
    for (const move of weak) byPhase[move.phase] += 1;

    // sort() keeps equal items in their order, so ties stay in game order.
    const key = [...weak].sort((a, b) => b.loss - a.loss).slice(0, KEY_MOMENTS);

    const groups = new Map<LessonTag, WeakMove[]>();
    for (const move of weak) {
      if (move.tag) groups.set(move.tag, [...(groups.get(move.tag) ?? []), move]);
    }
    const themes = [...groups.entries()]
      .map(([tag, moves]) => ({ tag, moves }))
      .sort((a, b) => b.moves.length - a.moves.length || totalLoss(b.moves) - totalLoss(a.moves));

    return {
      counts: counts[color],
      weak,
      byPhase,
      key,
      themes,
      unexplained: weak.filter((move) => move.tag === null).length,
    };
  };
  return { white: side("white"), black: side("black") };
}
