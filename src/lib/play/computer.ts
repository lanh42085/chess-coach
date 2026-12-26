"use client";

// Asks the engine for the computer's move at a given level.
import { getEngine } from "@/lib/engine/stockfish";
import { pickMove, type Level } from "./levels";

/** Shortest wait before the computer answers, so its move can be followed. */
const MIN_THINK_MS = 500;

/** The computer's move in engine notation, or null when it has none. */
export async function computerMove(fen: string, level: Level, signal: AbortSignal): Promise<string | null> {
  const started = Date.now();
  let best: string | null = null;
  let lines: Awaited<ReturnType<ReturnType<typeof getEngine>["chooseMove"]>>["lines"] = [];
  try {
    ({ best, lines } = await getEngine().chooseMove(fen, {
      depth: level.depth,
      lines: level.lines,
      skill: level.skill,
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
