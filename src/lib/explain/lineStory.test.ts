import { describe, expect, it } from "vitest";
import { judgement, moveStory, tellLine } from "./lineStory";

// Philidor after 1. e4 e5 2. Nf3 d6 3. d4 Bg4
const AFTER_BG4 = "rn1qkbnr/ppp2ppp/3p4/4p3/3PP1b1/5N2/PPP2PPP/RNBQKB1R w KQkq - 1 4";
const BEFORE_BG4 = "rnbqkbnr/ppp2ppp/3p4/4p3/3PP3/5N2/PPP2PPP/RNBQKB1R b KQkq - 0 3";

describe("telling an engine line", () => {
  it("says who takes what and counts the losses", () => {
    const story = tellLine(AFTER_BG4, ["d4e5", "g4f3", "d1f3", "d6e5", "f1c4"]);
    expect(story?.steps).toEqual([
      "4. dxe5: White's pawn takes the pawn on e5.",
      "4... Bxf3: Black's bishop takes the knight on f3.",
      "5. Qxf3: White's queen takes back on f3, capturing the bishop.",
      "5... dxe5: Black's pawn takes the pawn on e5.",
      "6. Bc4: White's bishop goes from f1 to c4.",
    ]);
    expect(story?.balance).toBe(
      "Counting only these moves: White loses a knight and a pawn; Black loses a pawn and a bishop.",
    );
  });

  it("stops after seven moves but finishes an exchange", () => {
    const quiet = tellLine("4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1", [
      "e1g1", "e8d8", "a1b1", "d8e8", "b1c1", "e8d8", "c1d1", "d8e8",
    ]);
    expect(quiet?.steps).toHaveLength(7);
    expect(quiet?.steps[0]).toBe("1. O-O: White castles.");
    expect(quiet?.balance).toBe("Nothing is taken in these moves.");
  });

  it("gives up on a line that does not fit the position", () => {
    expect(tellLine(AFTER_BG4, ["a1a8"])).toBeNull();
    expect(tellLine(AFTER_BG4, [])).toBeNull();
  });

  it("marks check and promotion", () => {
    const story = tellLine("7k/P7/8/8/8/8/8/K7 w - - 0 1", ["a7a8q"]);
    expect(story?.steps).toEqual(["1. a8=Q+: White's pawn goes from a7 to a8 and becomes a queen, giving check."]);
  });
});

describe("the engine's judgement in words", () => {
  it("grows with the score", () => {
    expect(judgement({ kind: "cp", value: 20 })).toBe("about equal");
    expect(judgement({ kind: "cp", value: 100 })).toBe("slightly better for White");
    expect(judgement({ kind: "cp", value: -250 })).toBe("clearly better for Black");
    expect(judgement({ kind: "cp", value: 600 })).toBe("winning for White");
    expect(judgement({ kind: "mate", value: -3 })).toBe("a forced checkmate for Black");
  });
});

describe("the story of a move", () => {
  it("tells the line after the move and the line the engine preferred", () => {
    const story = moveStory(
      BEFORE_BG4,
      "c8g4",
      { depth: 14, lines: [{ score: { kind: "cp", value: 40 }, pv: ["e5d4", "f3d4", "g8f6"] }] },
      { depth: 14, lines: [{ score: { kind: "cp", value: 100 }, pv: ["d4e5", "g4f3", "d1f3", "d6e5"] }] },
    );
    expect(story?.judgement).toBe(
      "The engine's judgement with best play: before the move, about equal; after it, slightly better for White.",
    );
    expect(story?.played.slice(0, 2)).toEqual([
      "3... Bg4: Black's bishop goes from c8 to g4.",
      "4. dxe5: White's pawn takes the pawn on e5.",
    ]);
    expect(story?.better[0]).toBe("3... exd4: Black's pawn takes the pawn on d4.");
    expect(story?.better.at(-1)).toBe("Counting only these moves: White loses a pawn; Black loses a pawn.");
  });
});
