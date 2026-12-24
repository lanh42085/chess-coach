// Turning an engine score into "how likely is White to win".
//
// A raw score is hard to judge: losing 100 centipawns matters a lot in an
// equal position and hardly at all when you are already a queen up. Winning
// chances fix that. The formula and its constants are the ones Lichess uses
// (scalachess, eval.scala, WinPercent.winningChances).
import type { Color } from "@/lib/chess/game";
import type { Score } from "./types";

const MULTIPLIER = -0.00368208;
const CEILING = 1000; // scores beyond +-10 pawns all count the same

function centipawns(score: Score): number {
  if (score.kind === "cp") return Math.max(-CEILING, Math.min(CEILING, score.value));
  if (score.kind === "mate") return score.value > 0 ? CEILING : -CEILING;
  if (score.winner === null) return 0; // draw
  return score.winner === "white" ? CEILING : -CEILING;
}

/** Winning chances for White, from -1 (Black wins) to +1 (White wins). */
export function winningChances(score: Score): number {
  return 2 / (1 + Math.exp(MULTIPLIER * centipawns(score))) - 1;
}

/** The same, from the given side's point of view. */
export function winningChancesFor(score: Score, color: Color): number {
  return color === "white" ? winningChances(score) : -winningChances(score);
}

/** White's share of the evaluation bar, 0 to 100. */
export function whiteWinPercent(score: Score): number {
  return 50 + 50 * winningChances(score);
}

/** Short label: "+1.3", "-0.4", "M3" (White mates in 3), "-M2", "1-0". */
export function formatScore(score: Score): string {
  if (score.kind === "over") {
    if (score.winner === null) return "½-½";
    return score.winner === "white" ? "1-0" : "0-1";
  }
  if (score.kind === "mate") return `${score.value < 0 ? "-" : ""}M${Math.abs(score.value)}`;
  const pawns = score.value / 100;
  return `${pawns > 0 ? "+" : ""}${pawns.toFixed(1)}`;
}
