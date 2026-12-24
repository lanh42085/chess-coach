// Stockfish talks in a text protocol called UCI. While thinking it prints
// lines such as:
//   info depth 12 seldepth 17 multipv 1 score cp 34 nodes 9001 pv e2e4 e7e5
// and when done:
//   bestmove e2e4 ponder e7e5
// These helpers turn those lines into data. No engine is needed to test them.
import type { Color } from "@/lib/chess/game";
import type { Score } from "@/lib/analysis/types";

export interface InfoLine {
  depth: number;
  /** 1 for the best line, 2 for the second best, ... */
  multipv: number;
  /** Score for the side to move, exactly as the engine reports it. */
  score: { kind: "cp" | "mate"; value: number };
  pv: string[];
}

export function parseInfo(line: string): InfoLine | null {
  const words = line.trim().split(/\s+/);
  if (words[0] !== "info") return null;
  // "lowerbound"/"upperbound" scores are unfinished estimates: skip them.
  if (words.includes("lowerbound") || words.includes("upperbound")) return null;

  const after = (name: string) => {
    const index = words.indexOf(name);
    return index === -1 ? undefined : words[index + 1];
  };
  const depth = Number(after("depth"));
  const scoreAt = words.indexOf("score");
  const pvAt = words.indexOf("pv");
  if (!Number.isInteger(depth) || scoreAt === -1 || pvAt === -1) return null;

  const kind = words[scoreAt + 1];
  const value = Number(words[scoreAt + 2]);
  if ((kind !== "cp" && kind !== "mate") || !Number.isInteger(value)) return null;

  return {
    depth,
    multipv: Number(after("multipv") ?? 1),
    score: { kind, value },
    pv: words.slice(pvAt + 1),
  };
}

/** "bestmove e2e4 ponder e7e5" -> "e2e4"; null when it is another kind of line. */
export function parseBestMove(line: string): string | null {
  const words = line.trim().split(/\s+/);
  return words[0] === "bestmove" ? (words[1] ?? "(none)") : null;
}

/** The engine scores for the side to move; the app always stores White's view. */
export function toWhiteScore(score: InfoLine["score"], turn: Color): Score {
  const sign = turn === "white" ? 1 : -1;
  return { kind: score.kind, value: score.value * sign };
}
