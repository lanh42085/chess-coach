"use client";

// Finished analyses are remembered in the browser, so opening a game again
// does not make the engine redo the work.
import type { PositionEval } from "@/lib/analysis/types";

const PREFIX = "chess-coach:analysis:v1:";
const INDEX_KEY = "chess-coach:analysis-index";
const MAX_STORED = 20;

interface Stored {
  depth: number;
  evals: PositionEval[];
}

export function loadAnalysis(gameId: string, depth: number, positions: number): PositionEval[] | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + gameId);
    if (!raw) return null;
    const stored = JSON.parse(raw) as Stored;
    // Ignore results made with other settings or for a different move count.
    return stored.depth === depth && stored.evals.length === positions ? stored.evals : null;
  } catch {
    return null;
  }
}

export function saveAnalysis(gameId: string, depth: number, evals: PositionEval[]): void {
  try {
    const index = (JSON.parse(window.localStorage.getItem(INDEX_KEY) ?? "[]") as string[]).filter(
      (id) => id !== gameId,
    );
    index.unshift(gameId);
    // Drop the oldest ones: browser storage is small.
    for (const old of index.splice(MAX_STORED)) window.localStorage.removeItem(PREFIX + old);
    window.localStorage.setItem(PREFIX + gameId, JSON.stringify({ depth, evals } satisfies Stored));
    window.localStorage.setItem(INDEX_KEY, JSON.stringify(index));
  } catch {
    // Storage full or blocked: the analysis just is not remembered.
  }
}
