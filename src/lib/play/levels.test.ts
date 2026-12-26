import { describe, expect, it } from "vitest";
import { START_FEN } from "@/lib/chess/game";
import { LEVELS, isLevelName, legalMoves, levelOf, pickMove, type Candidate, type Level } from "./levels";

const cp = (value: number, move: string): Candidate => ({ score: { kind: "cp", value }, pv: [move] });
/** A fixed list of "random" numbers, handed out in order. */
const fixed = (...values: number[]) => () => values.shift() ?? 0;

const candidates = [cp(40, "e2e4"), cp(30, "d2d4"), cp(-200, "g2g4")];
/** One of our own levels with numbers chosen for the test, so tuning the real ones does not break it. */
const own = (random: number, margin: number): Level => ({ ...levelOf("700"), random, margin });

describe("levels", () => {
  it("are listed weakest first, and unknown names fall back to the default", () => {
    expect(LEVELS.map((level) => level.id)).toEqual(["400", "700", "1000", "1300", "1500", "1800", "2100", "2400", "max"]);
    expect(levelOf("nonsense").id).toBe("1000");
    expect(levelOf("max").id).toBe("max");
  });

  it("limit the engine within what Stockfish accepts, rising with the level", () => {
    const elos = LEVELS.flatMap((level) => (level.engineElo === null ? [] : [level.engineElo]));
    expect(elos).toEqual([...elos].sort((a, b) => a - b));
    expect(Math.min(...elos)).toBeGreaterThanOrEqual(1320);
    expect(Math.max(...elos)).toBeLessThanOrEqual(3190);
    // Every level tells the engine when to stop.
    for (const level of LEVELS) expect(level.depth ?? level.movetime).toBeGreaterThan(0);
  });

  it("still understand the names used before", () => {
    expect(levelOf("beginner").id).toBe("400");
    expect(levelOf("club").id).toBe("1500");
    expect(isLevelName("casual")).toBe(true);
    expect(isLevelName("1800")).toBe(true);
    expect(isLevelName("godlike")).toBe(false);
    expect(isLevelName(1800)).toBe(false);
  });

  it("list legal moves in engine notation", () => {
    expect(legalMoves(START_FEN)).toHaveLength(20);
    expect(legalMoves("8/P7/8/8/8/8/8/k1K5 w - - 0 1")).toContain("a7a8q");
  });
});

describe("the move the computer plays", () => {
  it("is the engine's own choice on the engine's levels", () => {
    expect(pickMove(START_FEN, levelOf("1500"), "g1f3", candidates)).toBe("g1f3");
    expect(pickMove(START_FEN, levelOf("max"), "e2e4", candidates, fixed(0.99))).toBe("e2e4");
  });

  it("is one of the close candidates on our own levels", () => {
    // Margin 70: e4 and d4 qualify but g4 (240 worse) does not.
    expect(pickMove(START_FEN, own(0.04, 70), "e2e4", candidates, fixed(0.5, 0))).toBe("e2e4");
    expect(pickMove(START_FEN, own(0.04, 70), "e2e4", candidates, fixed(0.5, 0.99))).toBe("d2d4");
    // Margin 300 lets the poor move in as well.
    expect(pickMove(START_FEN, own(0.04, 300), "e2e4", candidates, fixed(0.5, 0.99))).toBe("g2g4");
  });

  it("is sometimes any legal move at all", () => {
    const legal = legalMoves(START_FEN);
    // First number below the level's chance -> a random legal move.
    expect(pickMove(START_FEN, own(0.3, 300), "e2e4", candidates, fixed(0.1, 0))).toBe(legal[0]);
    expect(pickMove(START_FEN, own(0.3, 300), "e2e4", candidates, fixed(0.1, 0.99))).toBe(legal[19]);
  });

  it("takes a checkmate in one, except at the very lowest level", () => {
    // Black to move: Qh4 is mate (fool's mate).
    const fen = "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2";
    const lines: Candidate[] = [{ score: { kind: "mate", value: -1 }, pv: ["d8h4"] }, cp(-300, "d7d5")];
    expect(pickMove(fen, levelOf("700"), "d8h4", lines, fixed(0, 0))).toBe("d8h4");
    expect(pickMove(fen, levelOf("400"), "d8h4", lines, fixed(0.1, 0))).not.toBe("d8h4");
  });

  it("never returns an illegal move, and null when there is none", () => {
    expect(pickMove(START_FEN, levelOf("1500"), "e2e5", [cp(0, "a1a8")])).toMatch(/^[a-h][1-8][a-h][1-8]$/);
    // No engine answer at all: any legal move.
    expect(pickMove(START_FEN, levelOf("700"), null, [], fixed(0))).toBe(legalMoves(START_FEN)[0]);
    // Stalemate: Black has no move.
    expect(pickMove("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1", levelOf("max"), null, [])).toBeNull();
  });
});
