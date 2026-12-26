"use client";

// Asks the engine for the computer's move at a given level.
import { getEngine } from "@/lib/engine/stockfish";
import { pickMove, type Level } from "./levels";

/** Shortest wait before the computer answers, so its move can be followed. */
const MIN_THINK_MS = 500;

/** How far the engine looks for a hint: enough to be sound, quick enough to feel instant. */
const HINT_DEPTH = 12;

/** The engine's best move for the player, at full strength whatever the level. */
export async function hintMove(fen: string): Promise<string | null> {
  try {
    const { best, lines } = await getEngine().chooseMove(fen, { depth: HINT_DEPTH, lines: 1 });
    return best ?? lines[0]?.pv[0] ?? null;
  } catch {
    return null;
  }
}

/** The computer's move in engine notation, or null when it has none. */
export async function computerMove(fen: string, level: Level, signal: AbortSignal): Promise<string | null> {
  const started = Date.now();
  let best: string | null = null;
  let lines: Awaited<ReturnType<ReturnType<typeof getEngine>["chooseMove"]>>["lines"] = [];
  try {
    ({ best, lines } = await getEngine().chooseMove(fen, {
      depth: level.depth ?? undefined,
      movetime: level.movetime ?? undefined,
      lines: level.lines,
      elo: level.engineElo ?? undefined,
      signal,
    }));
  } catch (error) {
    if (signal.aborted) throw error;
    // The engine failed to load or answer: still play something legal.
  }
  const move = pickMove(fen, level, best, lines);
  const wait = MIN_THINK_MS - (Date.now() - started);
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  if (signal.aborted) throw new DOMException("Aborted", "AbortError");
  return move;
}
