import { describe, expect, it } from "vitest";
import { START_FEN, playMove, type PlayedMove } from "@/lib/chess/game";
import { buildReports, classifyMove, countClasses, moveToUci } from "./classify";
import { formatLine, lineToSan } from "./lines";
import type { PositionEval, Score } from "./types";
import { formatScore, whiteWinPercent, winningChances } from "./winChance";

const cp = (value: number): Score => ({ kind: "cp", value });
const evalOf = (score: Score, best = "e2e4"): PositionEval => ({
  depth: 12,
  lines: [{ score, pv: [best] }],
});

describe("winningChances", () => {
  it("is 0 for an equal position and symmetric", () => {
    expect(winningChances(cp(0))).toBe(0);
    expect(winningChances(cp(150))).toBeCloseTo(-winningChances(cp(-150)));
  });

  it("matches the Lichess formula", () => {
    // 2 / (1 + exp(-0.00368208 * 100)) - 1
    expect(winningChances(cp(100))).toBeCloseTo(0.18206, 4);
  });

  it("treats everything beyond 10 pawns, and mates, the same", () => {
    expect(winningChances(cp(5000))).toBe(winningChances(cp(1000)));
    expect(winningChances({ kind: "mate", value: 3 })).toBe(winningChances(cp(1000)));
    expect(winningChances({ kind: "mate", value: -1 })).toBe(winningChances(cp(-1000)));
    expect(winningChances({ kind: "over", winner: null })).toBe(0);
  });

  it("gives the bar share in percent", () => {
    expect(whiteWinPercent(cp(0))).toBe(50);
    expect(whiteWinPercent({ kind: "over", winner: "black" })).toBeLessThan(5);
  });
});

describe("formatScore", () => {
  it("formats pawns, mates and results", () => {
    expect(formatScore(cp(134))).toBe("+1.3");
    expect(formatScore(cp(-40))).toBe("-0.4");
    expect(formatScore(cp(0))).toBe("0.0");
    expect(formatScore({ kind: "mate", value: 3 })).toBe("M3");
    expect(formatScore({ kind: "mate", value: -2 })).toBe("-M2");
    expect(formatScore({ kind: "over", winner: "white" })).toBe("1-0");
  });
});

describe("classifyMove", () => {
  const e4 = playMove(START_FEN, "e2", "e4") as PlayedMove;
  const a3 = playMove(START_FEN, "a2", "a3") as PlayedMove;

  it("calls the engine's first choice the best move", () => {
    expect(classifyMove(evalOf(cp(30)), evalOf(cp(30)), e4, START_FEN)?.class).toBe("best");
  });

  it("calls a move that loses little a good move", () => {
    expect(classifyMove(evalOf(cp(30)), evalOf(cp(10)), a3, START_FEN)?.class).toBe("good");
  });

  it("grades by how much winning chance was given away", () => {
    // From equal: -60cp ~ 0.11, -120cp ~ 0.22, -200cp ~ 0.35
    expect(classifyMove(evalOf(cp(0)), evalOf(cp(-60)), a3, START_FEN)?.class).toBe("inaccuracy");
    expect(classifyMove(evalOf(cp(0)), evalOf(cp(-120)), a3, START_FEN)?.class).toBe("mistake");
    expect(classifyMove(evalOf(cp(0)), evalOf(cp(-200)), a3, START_FEN)?.class).toBe("blunder");
  });

  it("judges Black's moves from Black's side", () => {
    const afterE4 = e4.fen;
    const blackMove = playMove(afterE4, "a7", "a6") as PlayedMove;
    // The score going UP is bad for Black.
    expect(classifyMove(evalOf(cp(0), "e7e5"), evalOf(cp(200)), blackMove, afterE4)?.class).toBe(
      "blunder",
    );
    expect(classifyMove(evalOf(cp(0), "e7e5"), evalOf(cp(-200)), blackMove, afterE4)?.class).toBe(
      "good",
    );
  });

  it("does not punish a small loss when already winning by a lot", () => {
    // +9 pawns -> +7 pawns: still completely winning.
    expect(classifyMove(evalOf(cp(900)), evalOf(cp(700)), a3, START_FEN)?.class).toBe("good");
  });

  it("flags walking into checkmate", () => {
    const after: PositionEval = { depth: 0, lines: [], over: { kind: "over", winner: "black" } };
    expect(classifyMove(evalOf(cp(0)), after, a3, START_FEN)?.class).toBe("blunder");
  });
});

describe("moveToUci", () => {
  it("adds the promotion piece", () => {
    const fen = "8/P6k/8/8/8/8/8/K7 w - - 0 1";
    expect(moveToUci(playMove(fen, "a7", "a8", "n") as PlayedMove)).toBe("a7a8n");
    expect(moveToUci(playMove(START_FEN, "g1", "f3") as PlayedMove)).toBe("g1f3");
  });
});

describe("buildReports and countClasses", () => {
  it("reports each move and counts per side", () => {
    const e4 = playMove(START_FEN, "e2", "e4") as PlayedMove;
    const a6 = playMove(e4.fen, "a7", "a6") as PlayedMove;
    const fens = [START_FEN, e4.fen, a6.fen];
    const evals = [evalOf(cp(30), "e2e4"), evalOf(cp(30), "e7e5"), evalOf(cp(150))];
    const reports = buildReports(fens, [e4, a6], evals);
    expect(reports.map((report) => report?.class)).toEqual(["best", "mistake"]);
    const counts = countClasses(fens, reports);
    expect(counts.white.best).toBe(1);
    expect(counts.black.mistake).toBe(1);
  });

  it("leaves a gap where the engine has not finished", () => {
    const e4 = playMove(START_FEN, "e2", "e4") as PlayedMove;
    expect(buildReports([START_FEN, e4.fen], [e4], [evalOf(cp(30))])).toEqual([null]);
  });
});


describe("lineToSan and formatLine", () => {
  it("converts engine moves to notation people read", () => {
    expect(lineToSan(START_FEN, ["e2e4", "e7e5", "g1f3"])).toEqual(["e4", "e5", "Nf3"]);
  });

  it("stops at a move that does not fit the position", () => {
    expect(lineToSan(START_FEN, ["e2e4", "e2e4"])).toEqual(["e4"]);
  });

  it("numbers the moves, also when Black starts", () => {
    expect(formatLine(START_FEN, ["e4", "e5", "Nf3"])).toBe("1. e4 e5 2. Nf3");
    const afterE4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
    expect(formatLine(afterE4, ["e5", "Nf3"])).toBe("1… e5 2. Nf3");
  });
});
