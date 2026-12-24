import { describe, expect, it } from "vitest";
import { parseBestMove, parseInfo, toWhiteScore } from "./uci";

describe("parseInfo", () => {
  it("reads depth, line number, score and moves", () => {
    const info = parseInfo(
      "info depth 12 seldepth 17 multipv 2 score cp -34 nodes 9001 nps 500000 time 18 pv e7e5 g1f3 b8c6",
    );
    expect(info).toEqual({
      depth: 12,
      multipv: 2,
      score: { kind: "cp", value: -34 },
      pv: ["e7e5", "g1f3", "b8c6"],
    });
  });

  it("reads a mate score", () => {
    expect(parseInfo("info depth 9 multipv 1 score mate -3 pv h7h8 g2g1")?.score).toEqual({
      kind: "mate",
      value: -3,
    });
  });

  it("defaults to line 1 when multipv is missing", () => {
    expect(parseInfo("info depth 5 score cp 10 pv e2e4")?.multipv).toBe(1);
  });

  it("ignores lines without a finished score and moves", () => {
    expect(parseInfo("info depth 12 currmove e2e4 currmovenumber 1")).toBeNull();
    expect(parseInfo("info depth 12 score cp 50 lowerbound pv e2e4")).toBeNull();
    expect(parseInfo("info string NNUE evaluation enabled")).toBeNull();
    expect(parseInfo("bestmove e2e4")).toBeNull();
  });
});

describe("parseBestMove", () => {
  it("returns the move", () => {
    expect(parseBestMove("bestmove e2e4 ponder e7e5")).toBe("e2e4");
    expect(parseBestMove("bestmove (none)")).toBe("(none)");
  });
  it("returns null for other lines", () => {
    expect(parseBestMove("info depth 1 score cp 0 pv e2e4")).toBeNull();
  });
});

describe("toWhiteScore", () => {
  it("keeps the sign when White is to move and flips it for Black", () => {
    expect(toWhiteScore({ kind: "cp", value: 80 }, "white")).toEqual({ kind: "cp", value: 80 });
    expect(toWhiteScore({ kind: "cp", value: 80 }, "black")).toEqual({ kind: "cp", value: -80 });
    expect(toWhiteScore({ kind: "mate", value: 2 }, "black")).toEqual({ kind: "mate", value: -2 });
  });
});
