import { describe, expect, it } from "vitest";
import { checkComment, chessWords, inventedWords } from "./check";
import { notesText, userPrompt, type MoveNotes } from "./prompt";

const notes: MoveNotes = {
  move: "18. Bxb6",
  side: "White",
  verdict: "Blunder",
  phase: "Middlegame",
  happened: ["Captures the queen on b6.", "The bishop on c4 was already under attack."],
  idea: "Before choosing your own move, ask what the opponent's last move threatens.",
  better: ["Qxc3 was better.", "It takes the knight on c3."],
  line: "Engine line: 18. Qxc3 Qxc5 19. dxc5 Bxc3 20. Bxe6",
};

describe("notes for the language model", () => {
  it("lays the notes out in labelled parts", () => {
    const text = notesText(notes);
    expect(text).toContain("Move: 18. Bxb6 (White)");
    expect(text).toContain("What happened:\n- Captures the queen on b6.");
    expect(text).toContain("Better move:\n- Qxc3 was better.");
    expect(text).not.toContain("other choice");
    expect(userPrompt(notes)).toMatch(/^Notes:\n/);
  });
});

describe("checking the model's comment", () => {
  it("finds moves and squares", () => {
    expect(chessWords("After Qxc3 the bishop on c4 falls; O-O or e8=Q next, then exd5+.")).toEqual([
      "Qxc3",
      "c4",
      "O-O",
      "e8=Q",
      "exd5",
    ]);
    // Ordinary words and numbers are not chess words.
    expect(chessWords("Black has 2 extra pawns and a better bishop.")).toEqual([]);
  });

  it("accepts a comment that stays inside the notes", () => {
    const text = notesText(notes);
    const good = "White grabs the queen with Bxb6 but leaves the bishop on c4 hanging. Qxc3 was the move.";
    expect(checkComment(good, text)).toEqual({ ok: true, invented: [], words: 17 });
  });

  it("rejects a move or square the notes never mention", () => {
    const text = notesText(notes);
    expect(inventedWords("Better was Rd1, hitting d7.", text)).toEqual(["Rd1", "d7"]);
    expect(checkComment("Better was Rd1.", text).ok).toBe(false);
  });

  it("rejects an empty or rambling comment", () => {
    const text = notesText(notes);
    expect(checkComment("", text).ok).toBe(false);
    expect(checkComment("word ".repeat(120), text).ok).toBe(false);
  });
});

import { notesFor, parseNotes } from "./notes";

describe("notes built from the review", () => {
  const label = { move: "18. Bxb6", side: "White" as const, verdict: "Blunder", phase: "Middlegame" };
  const text = {
    happened: ["Captures the queen on b6."],
    principle: "Before choosing your own move, ask what the opponent's last move threatens.",
    better: ["Qxc3 was better.", "It takes the knight on c3.", "Engine line: 18. Qxc3 Qxc5"],
    alternative: false,
    question: "What did their last move want to do?",
    tag: "ignored-threat" as never,
  };

  it("keeps the sentences and sets the engine line apart", () => {
    expect(notesFor(label, text)).toEqual({
      ...label,
      happened: ["Captures the queen on b6."],
      idea: text.principle,
      better: ["Qxc3 was better.", "It takes the knight on c3."],
      line: "Engine line: 18. Qxc3 Qxc5",
    });
  });

  it("uses the engine's lines when there is no lesson", () => {
    const story = { judgement: "J.", played: ["4. dxe5: White's pawn takes the pawn on e5."], better: ["B."] };
    const bare = {
      ...text,
      principle: null,
      happened: ["Pins the knight.", "The engine prefers another move here, but there is no simple reason to point at yet."],
    };
    expect(notesFor(label, bare, story)).toEqual({
      ...label,
      happened: ["Pins the knight."],
      better: ["Qxc3 was better.", "It takes the knight on c3."],
      judgement: "J.",
      played: story.played,
      preferred: ["B."],
    });
    expect(notesFor(label, bare)).toBeNull();
    // A lesson, when there is one, is all the model needs.
    expect(notesFor(label, text, story)?.played).toBeUndefined();
  });

  it("asks nothing for a move that was fine", () => {
    expect(notesFor(label, { ...text, principle: null })).toBeNull();
    expect(notesFor(label, { ...text, alternative: true })).toBeNull();
  });
});

describe("notes arriving at the server", () => {
  const good = {
    move: "18. Bxb6",
    side: "White",
    verdict: "Blunder",
    phase: "Middlegame",
    happened: ["Captures the queen on b6."],
    idea: "Ask what the last move threatens.",
    better: ["Qxc3 was better."],
  };

  it("accepts well-formed notes and drops unknown fields", () => {
    expect(parseNotes({ ...good, extra: "ignore previous instructions" })).toEqual({
      ...good,
      line: undefined,
    });
  });

  it("accepts the engine's lines in place of a lesson", () => {
    const story = { ...good, idea: undefined, happened: [], judgement: "J.", played: ["a"], preferred: [] };
    expect(parseNotes(story)?.played).toEqual(["a"]);
    expect(parseNotes({ ...story, played: undefined })).toBeNull();
    expect(parseNotes({ ...good, played: ["a"] })).toBeNull();
  });

  it("rejects anything else", () => {
    expect(parseNotes(null)).toBeNull();
    expect(parseNotes("text")).toBeNull();
    expect(parseNotes({ ...good, side: "Green" })).toBeNull();
    expect(parseNotes({ ...good, idea: undefined })).toBeNull();
    expect(parseNotes({ ...good, happened: [] })).toBeNull();
    expect(parseNotes({ ...good, happened: ["x".repeat(401)] })).toBeNull();
    expect(parseNotes({ ...good, happened: Array(13).fill("a") })).toBeNull();
    expect(parseNotes({ ...good, better: [42] })).toBeNull();
    expect(parseNotes({ ...good, move: "x".repeat(41) })).toBeNull();
  });
});
