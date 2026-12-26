import { describe, expect, it } from "vitest";
import { START_FEN } from "@/lib/chess/game";
import { LEVELS, legalMoves, levelOf, pickMove, type Candidate } from "./levels";

const cp = (value: number, move: string): Candidate => ({ score: { kind: "cp", value }, pv: [move] });
/** A fixed list of "random" numbers, handed out in order. */
const fixed = (...values: number[]) => () => values.shift() ?? 0;

const candidates = [cp(40, "e2e4"), cp(30, "d2d4"), cp(-200, "g2g4")];

describe("levels", () => {
  it("are listed weakest first, and unknown names fall back to the default", () => {
    expect(LEVELS.map((level) => level.id)).toEqual(["beginner", "novice", "casual", "club", "strong", "max"]);
    expect(levelOf("nonsense").id).toBe("casual");
    expect(levelOf("max").id).toBe("max");
  });

  it("list legal moves in engine notation", () => {
    expect(legalMoves(START_FEN)).toHaveLength(20);
    expect(legalMoves("8/P7/8/8/8/8/8/k1K5 w - - 0 1")).toContain("a7a8q");
  });
});

describe("the move the computer plays", () => {
  it("is the engine's own choice on the upper levels", () => {
    expect(pickMove(START_FEN, levelOf("club"), "g1f3", candidates)).toBe("g1f3");
    expect(pickMove(START_FEN, levelOf("max"), "e2e4", candidates, fixed(0.99))).toBe("e2e4");
  });

  it("is one of the close candidates on the lower levels", () => {
    // casual: margin 70, so e4 and d4 qualify but g4 (240 worse) does not.
    const casual = levelOf("casual");
    expect(pickMove(START_FEN, casual, "e2e4", candidates, fixed(0.5, 0))).toBe("e2e4");
    expect(pickMove(START_FEN, casual, "e2e4", candidates, fixed(0.5, 0.99))).toBe("d2d4");
    // beginner: margin 300 lets the poor move in as well.
    expect(pickMove(START_FEN, levelOf("beginner"), "e2e4", candidates, fixed(0.5, 0.99))).toBe("g2g4");
  });

  it("is sometimes any legal move at all", () => {
    const legal = legalMoves(START_FEN);
    // First number below the level's chance -> a random legal move.
    expect(pickMove(START_FEN, levelOf("beginner"), "e2e4", candidates, fixed(0.1, 0))).toBe(legal[0]);
    expect(pickMove(START_FEN, levelOf("beginner"), "e2e4", candidates, fixed(0.1, 0.99))).toBe(legal[19]);
  });

  it("takes a checkmate in one, except at the very lowest level", () => {
    // Black to move: Qh4 is mate (fool's mate).
    const fen = "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2";
    const lines: Candidate[] = [{ score: { kind: "mate", value: -1 }, pv: ["d8h4"] }, cp(-300, "d7d5")];
    expect(pickMove(fen, levelOf("novice"), "d8h4", lines, fixed(0, 0))).toBe("d8h4");
    expect(pickMove(fen, levelOf("beginner"), "d8h4", lines, fixed(0.1, 0))).not.toBe("d8h4");
  });

  it("never returns an illegal move, and null when there is none", () => {
    expect(pickMove(START_FEN, levelOf("club"), "e2e5", [cp(0, "a1a8")])).toMatch(/^[a-h][1-8][a-h][1-8]$/);
    // No engine answer at all: any legal move.
    expect(pickMove(START_FEN, levelOf("novice"), null, [], fixed(0))).toBe(legalMoves(START_FEN)[0]);
    // Stalemate: Black has no move.
    expect(pickMove("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1", levelOf("max"), null, [])).toBeNull();
  });
});
