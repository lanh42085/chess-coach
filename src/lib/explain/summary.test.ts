import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import type { MoveClass, MoveReport } from "@/lib/analysis/types";
import type { LessonTag } from "./explainMove";
import type { Phase } from "./phase";
import { summarizeGame } from "./summary";

// Eight moves; fens[i] is the position move i is played from.
const chess = new Chess();
const fens = [chess.fen()];
for (const san of ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6"]) {
  chess.move(san);
  fens.push(chess.fen());
}

const report = (moveClass: MoveClass, loss = 0): MoveReport => ({ class: moveClass, loss });

describe("the end-of-game summary", () => {
  const reports = [
    report("best"),
    report("inaccuracy", 0.12), // Black, move 2
    report("mistake", 0.25), // White, move 3
    report("good"),
    report("blunder", 0.5), // White, move 5
    report("blunder", 0.4), // Black, move 6
    report("inaccuracy", 0.11), // White, move 7
    null, // not analysed
  ];
  const phases: Phase[] = [
    "opening", "opening", "opening", "opening",
    "middlegame", "middlegame", "endgame", "endgame",
  ];
  const tags: (LessonTag | null)[] = [
    null, "opening-center", "hanging-piece", null, "hanging-piece", null, "passive-king", null,
  ];
  const summary = summarizeGame(fens, reports, phases, tags);

  it("splits the weak moves by side", () => {
    expect(summary.white.weak.map((move) => move.ply)).toEqual([3, 5, 7]);
    expect(summary.black.weak.map((move) => move.ply)).toEqual([2, 6]);
    expect(summary.white.counts).toMatchObject({ best: 1, mistake: 1, blunder: 1, inaccuracy: 1 });
  });

  it("counts them by part of the game", () => {
    expect(summary.white.byPhase).toEqual({ opening: 1, middlegame: 1, endgame: 1 });
    expect(summary.black.byPhase).toEqual({ opening: 1, middlegame: 1, endgame: 0 });
  });

  it("puts the costliest moves first", () => {
    expect(summary.white.key.map((move) => move.ply)).toEqual([5, 3, 7]);
    expect(summary.black.key.map((move) => move.ply)).toEqual([6, 2]);
  });

  it("groups the lessons, the most frequent first", () => {
    expect(summary.white.themes.map((theme) => [theme.tag, theme.moves.length])).toEqual([
      ["hanging-piece", 2],
      ["passive-king", 1],
    ]);
    expect(summary.white.unexplained).toBe(0);
    expect(summary.black.themes.map((theme) => theme.tag)).toEqual(["opening-center"]);
    expect(summary.black.unexplained).toBe(1);
  });

  it("keeps at most three key moments, and breaks ties on cost", () => {
    const many = summarizeGame(
      fens,
      [report("blunder", 0.3), null, report("blunder", 0.6), null, report("mistake", 0.2), null, report("mistake", 0.25), null],
      phases,
      ["fork", null, "pin", null, "fork", null, "pin", null],
    );
    expect(many.white.key.map((move) => move.ply)).toEqual([3, 1, 7]);
    // Two each: the pair that cost more comes first.
    expect(many.white.themes.map((theme) => theme.tag)).toEqual(["pin", "fork"]);
  });

  it("is empty for a clean game", () => {
    const clean = summarizeGame(fens, fens.slice(1).map(() => report("best")), phases, []);
    expect(clean.white).toMatchObject({ weak: [], key: [], themes: [], unexplained: 0 });
  });
});
