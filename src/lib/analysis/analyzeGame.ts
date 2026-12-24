"use client";

import { gameStatus } from "@/lib/chess/game";
import { getEngine } from "@/lib/engine/stockfish";
import type { PositionEval } from "./types";

/** Depth for a whole game: deep enough to catch tactics, fast enough to wait for. */
export const GAME_DEPTH = 14;
/** Depth for the single position on screen. */
export const LIVE_DEPTH = 16;

/** The result when the game is over in this position, otherwise null. */
export function finishedEval(fen: string): PositionEval | null {
  const status = gameStatus([fen]);
  if (status.kind === "checkmate") {
    return { depth: 0, lines: [], over: { kind: "over", winner: status.winner } };
  }
  if (status.kind === "draw") return { depth: 0, lines: [], over: { kind: "over", winner: null } };
  return null;
}

/**
 * Evaluate every position of a game, one after another.
 * `known` holds evaluations from an earlier run; those are not redone.
 */
export async function analyzeGame(
  fens: readonly string[],
  known: readonly (PositionEval | undefined)[],
  onPosition: (index: number, evaluation: PositionEval) => void,
  signal: AbortSignal,
): Promise<void> {
  const engine = getEngine();
  for (let index = 0; index < fens.length; index += 1) {
    if (signal.aborted) return;
    if (known[index]) continue;
    const evaluation =
      finishedEval(fens[index]) ??
      (await engine.analyze(fens[index], { depth: GAME_DEPTH, lines: 2, signal }));
    onPosition(index, evaluation);
  }
}
