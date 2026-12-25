import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { classifyMove } from "@/lib/analysis/classify";
import type { MoveClass, PositionEval } from "@/lib/analysis/types";
import { START_FEN, playMove, type PlayedMove } from "@/lib/chess/game";
import { cancelTrades, exchangeValue, passTurn, playLine, threatValue } from "./board";
import { describeMove, listPieces } from "./describe";
import { canMate } from "./endgame";
import { explainMove } from "./explainMove";
import { minorsAtHome, minorsOut } from "./opening";
import { catches, inOpposition, isPassed, keySquares } from "./pawnEndings";
import { cutsOff, oppositeBishops, rookBehindPasser, rookReach, wrongBishop } from "./pieceEndings";
import { phasesOf, type Phase } from "./phase";
import { lineWords, moveWords } from "./words";
import { inTablebase, menOf, parseTablebase, type Tablebase, type Wdl } from "@/lib/tablebase";

/** A made-up engine result: score in centipawns (White's view) and a line. */
const cp = (value: number, ...pv: string[]): PositionEval => ({
  depth: 14,
  lines: [{ score: { kind: "cp", value }, pv }],
});
const mate = (value: number, ...pv: string[]): PositionEval => ({
  depth: 14,
  lines: [{ score: { kind: "mate", value }, pv }],
});

/** Explain the move from -> to in `fen`, given what the engine "said". */
function explain(
  fen: string,
  from: string,
  to: string,
  moveClass: MoveClass,
  best: string,
  before: PositionEval,
  after: PositionEval,
) {
  const move = playMove(fen, from, to);
  if (!move) throw new Error("illegal test move");
  const explanation = explainMove({
    fenBefore: fen,
    move,
    report: { class: moveClass, loss: 0.4, best },
    evalBefore: before,
    evalAfter: after,
  });
  if (!explanation) throw new Error("no explanation");
  return { explanation, text: describeMove(fen, explanation) };
}

describe("exchangeValue", () => {
  it("counts an undefended piece at full value", () => {
    expect(exchangeValue("4k3/8/8/3p4/4N3/8/8/4K3 b - - 0 1", "e4")).toBe(3);
  });
  it("subtracts what the recapture costs", () => {
    // pawn takes knight (3), pawn takes back (1)
    expect(exchangeValue("4k3/8/8/3p4/4N3/3P4/8/4K3 b - - 0 1", "e4")).toBe(2);
  });
  it("is zero when capturing would lose material", () => {
    // queen takes a pawn that is defended by a pawn
    expect(exchangeValue("4k3/8/3p4/4p3/8/8/4Q3/4K3 w - - 0 1", "e5")).toBe(0);
  });
});

describe("threatValue and passTurn", () => {
  const fen = "4k3/8/8/3p4/4N3/8/8/4K3 w - - 0 1";
  it("asks what the side not on move could win", () => {
    expect(threatValue(fen, "e4", "black")).toBe(3);
    expect(threatValue(fen, "d5", "white")).toBe(0);
  });
  it("refuses to pass when in check", () => {
    expect(passTurn("4k3/8/8/8/8/8/4r3/4K3 w - - 0 1")).toBeNull();
  });
});

describe("playLine and cancelTrades", () => {
  it("counts captures for the side that moves first", () => {
    const line = playLine("4k3/8/8/3p4/4N3/3P4/8/4K3 b - - 0 1", ["d5e4", "d3e4"]);
    expect(line.sans).toEqual(["dxe4", "dxe4"]);
    expect(line.net).toBe(2);
    expect(line.lost).toEqual({ white: ["n"], black: ["p"] });
  });
  it("removes even trades", () => {
    expect(cancelTrades(["n", "p"], ["b"])).toEqual({ lost: ["p"], won: [] });
  });
});

describe("phasesOf", () => {
  it("starts in the opening and never goes back", () => {
    const endgame = "4k3/8/8/8/8/8/4P3/4K2R w - - 0 40";
    expect(phasesOf([START_FEN, endgame, START_FEN])).toEqual(["opening", "endgame", "endgame"]);
  });
  it("calls a developed position with many pieces the middlegame", () => {
    const fen = "r2q1rk1/ppp2ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPP2PPP/R2Q1RK1 w - - 0 8";
    expect(phasesOf([fen])).toEqual(["middlegame"]);
  });
});

describe("explainMove", () => {
  it("sees a piece moved to a square where it is simply taken", () => {
    const { explanation, text } = explain(
      "4k3/8/8/3p4/8/8/3N4/4K3 w - - 0 1", "d2", "e4", "blunder", "d2f3",
      cp(300, "d2f3"), cp(-100, "d5e4"),
    );
    expect(explanation.problem).toEqual({
      tag: "hanging-piece", piece: "n", square: "e4", how: "moved-undefended",
    });
    expect(explanation.consequence?.lost).toEqual(["n"]);
    expect(text.happened.join(" ")).toContain("can simply be taken");
    expect(text.principle).not.toBeNull();
    expect(text.question).not.toBeNull();
    expect(text.better[0]).toBe("Nf3 was better.");
  });

  it("sees an attacked piece that was left where it was", () => {
    const { explanation } = explain(
      "4k3/8/8/3p4/4N3/8/8/4K3 w - - 0 1", "e1", "d1", "blunder", "e4c3",
      cp(300, "e4c3"), cp(-100, "d5e4"),
    );
    expect(explanation.problem).toEqual({ tag: "missed-threat", piece: "n", square: "e4" });
  });

  it("sees a defender walking away", () => {
    const { explanation } = explain(
      "4r1k1/8/8/8/4N3/3P4/8/6K1 w - - 0 1", "d3", "d4", "blunder", "g1f2",
      cp(-200, "g1f2"), cp(-500, "e8e4"),
    );
    expect(explanation.problem).toEqual({
      tag: "hanging-piece", piece: "n", square: "e4", how: "unguarded",
    });
  });

  it("sees a capture on a square that is defended as often as attacked", () => {
    const { explanation, text } = explain(
      "4k3/8/3p4/4p3/8/8/4Q3/4K3 w - - 0 1", "e2", "e5", "blunder", "e2e4",
      cp(700, "e2e4"), cp(-100, "d6e5"),
    );
    expect(explanation.problem).toMatchObject({
      tag: "count-attackers", gave: "q", got: "p", attackers: 1, defenders: 1,
    });
    expect(text.happened.join(" ")).toContain("has given up a queen for a pawn");
  });

  it("sees a free piece that was not taken", () => {
    const { explanation, text } = explain(
      "r3k3/8/8/8/8/8/6B1/4K3 w - - 0 1", "e1", "d1", "mistake", "g2a8",
      cp(0, "g2a8"), cp(-200, "a8a2"),
    );
    expect(explanation.problem).toEqual({ tag: "missed-capture", piece: "r", square: "a8" });
    expect(text.better).toContain("It takes the rook on a8.");
  });

  it("sees a missed checkmate", () => {
    const { explanation, text } = explain(
      "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1", "g1", "f1", "mistake", "a1a8",
      mate(1, "a1a8"), cp(500, "g8f8"),
    );
    expect(explanation.problem).toEqual({ tag: "back-rank", side: "missed", moves: 1 });
    expect(text.better).toContain("It leads to checkmate in 1.");
  });

  it("sees a move that allows checkmate", () => {
    const { explanation } = explain(
      "r5k1/8/8/8/8/8/5PPP/1R4K1 w - - 0 1", "b1", "b7", "blunder", "g2g3",
      cp(0, "g2g3"), mate(-1, "a8a1"),
    );
    expect(explanation.problem).toEqual({ tag: "allowed-mate", moves: 1 });
  });

  it("describes a good move: what it defends", () => {
    const { explanation, text } = explain(
      "4r1k1/8/8/8/4N3/8/3P4/6K1 w - - 0 1", "d2", "d3", "best", "d2d3",
      cp(-200, "d2d3"), cp(-200, "g8g7"),
    );
    expect(explanation.problem).toBeNull();
    expect(explanation.facts).toContainEqual({ kind: "defends", piece: "n", square: "e4" });
    expect(text.principle).toBeNull();
    expect(text.better).toEqual([]);
  });

  it("describes a good move: what it threatens", () => {
    const { explanation } = explain(
      "r3k3/8/8/8/8/8/8/4KB2 w - - 0 1", "f1", "g2", "good", "f1g2",
      cp(0, "f1g2"), cp(0, "a8a1"),
    );
    expect(explanation.facts).toContainEqual({ kind: "threatens", piece: "r", square: "a8" });
  });

  it("describes an attack on a defended equal piece as an offer to trade", () => {
    const { explanation, text } = explain(
      "rnbqkbnr/ppp2ppp/4p3/3p4/3P1B2/4P3/PPP2PPP/RN1QKBNR b KQkq - 0 3", "f8", "d6", "good", "c7c5",
      cp(10, "c7c5"), cp(20, "f4d6"),
    );
    expect(explanation.facts).toEqual([
      { kind: "attacks", piece: "b", square: "f4", with: "b", trade: true },
    ]);
    expect(text.happened).toEqual(["Attacks the bishop on f4 and offers to trade bishops."]);
  });

  it("describes a bishop attacking a defended knight and a defended pawn", () => {
    const knight = explain(
      "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3", "f1", "b5", "best", "f1b5",
      cp(20, "f1b5"), cp(20, "a7a6"),
    );
    expect(knight.text.happened).toEqual([
      "Attacks the knight on c6 and offers to trade the bishop for it.",
    ]);
    const pawn = explain(
      "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3", "f1", "c4", "best", "f1c4",
      cp(20, "f1c4"), cp(20, "g8f6"),
    );
    expect(pawn.text.happened).toEqual(["Attacks the pawn on f7, which is defended."]);
  });

  it("calls a move quiet only when it attacks nothing", () => {
    const { text } = explain(START_FEN, "d2", "d4", "best", "d2d4", cp(20, "d2d4"), cp(20, "d7d5"));
    expect(text.happened).toEqual(["A quiet move."]);
  });

  it("does not invent a reason for a weak move it cannot explain", () => {
    const { explanation, text } = explain(
      "4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1", "a2", "a3", "inaccuracy", "e2e4",
      cp(30, "e2e4", "e7e5"), cp(-20, "e7e5", "e2e4"),
    );
    expect(explanation.problem).toBeNull();
    expect(text.happened.join(" ")).toContain("no simple reason");
  });
});

describe("listPieces", () => {
  it("writes pieces as words", () => {
    expect(listPieces(["n"])).toBe("a knight");
    expect(listPieces(["n", "p", "p"])).toBe("a knight and two pawns");
  });
});

describe("moves in plain words", () => {
  it("says quiet moves, captures and checks", () => {
    expect(moveWords(START_FEN, "e4")).toBe("pawn to e4");
    expect(moveWords(START_FEN, "Nf3")).toBe("knight to f3");
    const queenHangs = "rnbqkbnr/ppp2ppp/3bp3/3p2B1/3P4/4P3/PPP2PPP/RN1QKBNR w KQkq - 2 5";
    expect(moveWords(queenHangs, "Bxd8")).toBe("bishop takes queen on d8");
    expect(moveWords("4k3/8/8/8/8/8/8/4KQ2 w - - 0 1", "Qb5+")).toBe("queen to b5, check");
  });

  it("says castling, promotion and checkmate", () => {
    const castle = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
    expect(moveWords(castle, "O-O")).toBe("castles kingside");
    expect(moveWords(castle, "O-O-O")).toBe("castles queenside");
    expect(moveWords("8/4P3/8/8/8/k7/8/4K3 w - - 0 1", "e8=Q")).toBe(
      "pawn to e8, promoting to a queen",
    );
    expect(moveWords("6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1", "Ra8#")).toBe("rook to a8, checkmate");
  });

  it("says which piece moved when two of a kind could", () => {
    expect(moveWords("4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1", "Nbd2")).toBe("knight from b1 to d2");
  });

  it("names the side before each move of a line", () => {
    const queenHangs = "rnbqkbnr/ppp2ppp/3bp3/3p2B1/3P4/4P3/PPP2PPP/RN1QKBNR b KQkq - 2 4";
    expect(lineWords(queenHangs, ["h6", "Bxd8", "Kxd8"])).toBe(
      "4… Black: pawn to h6; 5. White: bishop takes queen on d8; 5… Black: king takes bishop on d8",
    );
  });

  it("writes a whole explanation in words when asked", () => {
    const fen = "rnbqkbnr/ppp2ppp/3bp3/3p4/3P1B2/4P3/PPP2PPP/RN1QKBNR w KQkq - 1 4";
    const move = playMove(fen, "f4", "g5")!;
    const explanation = explainMove({
      fenBefore: fen,
      move,
      report: { class: "blunder", loss: 0.5, best: "f4d6" },
      evalBefore: cp(20, "f4d6", "c7d6"),
      evalAfter: cp(-600, "d8g5", "c2c4"),
    })!;
    const text = describeMove(fen, explanation, "words");
    expect(text.happened).toContain("White has lost a bishop. The moves: 4. White: bishop to g5; 4… Black: queen takes bishop on g5.");
    expect(text.better[0]).toBe("Bishop takes bishop on d6 was better.");
  });
});

describe("opening remarks", () => {
  /** Plays the moves from `start` and explains the last one. */
  function explainLast(
    sans: string[],
    moveClass: MoveClass,
    best: string,
    reply: string,
    phase: Phase = "opening",
    start = START_FEN,
  ) {
    const chess = new Chess(start);
    const played: PlayedMove[] = [];
    let fenBefore = start;
    for (const san of sans) {
      fenBefore = chess.fen();
      const move = chess.move(san);
      played.push({ san: move.san, from: move.from, to: move.to, fen: chess.fen() });
    }
    const explanation = explainMove({
      fenBefore,
      move: played[played.length - 1],
      previous: played[played.length - 2],
      report: { class: moveClass, loss: 0.15, best },
      evalBefore: cp(20, best),
      evalAfter: cp(-60, reply),
      history: played.slice(0, -1),
      phase,
    });
    if (!explanation) throw new Error("no explanation");
    return { explanation, text: describeMove(fenBefore, explanation) };
  }

  it("counts knights and bishops at home and out", () => {
    expect(minorsAtHome(START_FEN, "white")).toBe(4);
    const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
    expect(minorsOut(fen, "white")).toBe(1);
    expect(minorsAtHome(fen, "black")).toBe(3);
  });

  it("says what a good opening move does", () => {
    expect(explainLast(["e4"], "best", "e2e4", "e7e5").text.happened).toEqual([
      "Puts a pawn in the centre.",
      "Opens a line for the bishop.",
    ]);
    expect(explainLast(["e4", "e5", "Nf3"], "best", "g1f3", "b8c6").text.happened).toEqual([
      "Now threatens to win the pawn on e5.",
      "Brings the knight into the game.",
    ]);
    const castle = explainLast(["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "O-O"], "best", "e1g1", "g8f6");
    expect(castle.text.happened).toEqual(["Castles: the king is safer and the rook comes into play."]);
  });

  it("names the opening rule a weak move breaks", () => {
    const queen = explainLast(["e4", "e5", "Qh5"], "inaccuracy", "g1f3", "b8c6");
    expect(queen.text.tag).toBe("early-queen");
    expect(queen.text.happened).toContain(
      "The queen comes out while four knights and bishops are still at home.",
    );

    const twice = explainLast(["e4", "e5", "Nf3", "Nc6", "Ng1"], "inaccuracy", "f1b5", "g8f6");
    expect(twice.text.tag).toBe("same-piece-twice");

    const king = explainLast(["e4", "e5", "Ke2"], "mistake", "g1f3", "g8f6");
    expect(king.text.tag).toBe("lost-castling");

    const slow = explainLast(["e4", "Nf6", "d3", "Nc6", "a3"], "inaccuracy", "g1f3", "e7e5");
    expect(slow.text.tag).toBe("opening-development");
    expect(slow.text.happened).toContain(
      "This side has no knights and bishops out, the opponent has two, and this move does not bring out another.",
    );
  });

  it("does not blame a good move, and leaves the rules out after the opening", () => {
    expect(explainLast(["e4", "e5", "Qh5"], "good", "g1f3", "b8c6").text.tag).toBeNull();
    const later = explainLast(["e4", "e5", "Nf3", "Nc6", "Ng1"], "inaccuracy", "f1b5", "g8f6", "middlegame");
    expect(later.text.tag).toBeNull();
  });

  it("does not call an even trade a losing capture", () => {
    // Knight takes bishop, pawn takes knight: nothing is lost.
    const fen = "r1bqkb1r/5p1p/2p2np1/pp1pp3/3nP3/1B1Q4/PPPP1PPP/RNB2KNR b kq - 1 10";
    const move = playMove(fen, "d4", "b3")!;
    const explanation = explainMove({
      fenBefore: fen,
      move,
      report: { class: "inaccuracy", loss: 0.12, best: "a5a4" },
      evalBefore: cp(-300, "a5a4"),
      evalAfter: cp(-200, "a2b3"),
    })!;
    expect(explanation.problem).toBeNull();
  });

  it("reminds a king stuck in the middle to castle", () => {
    const fen = "r1bq1rk1/pppp1ppp/2n2n2/2b5/2B5/2N2N2/PPPP1PPP/R1BQK2R w KQ - 0 12";
    const late = explainLast(["a3"], "inaccuracy", "e1g1", "f8e8", "middlegame", fen);
    expect(late.text.tag).toBe("late-castling");
  });
});

describe("basic tactics", () => {
  /** What a quiet, good move from -> to is said to do. */
  const happened = (fen: string, from: string, to: string) =>
    explain(fen, from, to, "best", from + to, cp(0, from + to), cp(0)).text.happened;

  it("names a fork, but not when the forking piece can be taken", () => {
    expect(happened("r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1", "d5", "c7")).toEqual([
      "Gives check.",
      "Forks the king and the rook with the knight.",
    ]);
    expect(happened("r3k3/8/3b4/3N4/8/8/8/4K3 w - - 0 1", "d5", "c7")).toEqual(["Gives check."]);
  });

  it("names a pin, but not when the pinned piece can take the pinner", () => {
    expect(happened("4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1", "f1", "b5")).toEqual([
      "Pins the knight on c6 to the king.",
    ]);
    expect(happened("4k3/8/2b5/8/8/8/8/4KB2 w - - 0 1", "f1", "b5")).not.toContain(
      "Pins the bishop on c6 to the king.",
    );
  });

  it("names a skewer through the king", () => {
    expect(happened("4k2r/8/8/8/8/8/8/R3K3 w - - 0 1", "a1", "a8")).toEqual([
      "Gives check.",
      "Skewers the king and the rook behind it.",
    ]);
    // With a defended bishop behind the king there is nothing to win.
    expect(happened("4k1b1/8/7n/8/8/8/8/R3K3 w - - 0 1", "a1", "a8")).toEqual(["Gives check."]);
  });

  it("names a discovered attack", () => {
    expect(happened("6k1/4q3/8/8/4N3/8/8/4R1K1 w - - 0 1", "e4", "g3")).toEqual([
      "Uncovers an attack by the rook on the queen on e7.",
    ]);
    // Against a defended rook the rook behind wins nothing.
    expect(happened("4r1k1/4r3/8/8/4N3/8/8/4R1K1 w - - 0 1", "e4", "g3")).not.toContain(
      "Uncovers an attack by the rook on the rook on e7.",
    );
  });

  it("names a trapped piece, but not one that can still get away", () => {
    expect(happened("6k1/8/8/1pp5/8/1B6/P1P5/6K1 b - - 0 1", "c5", "c4")).toEqual([
      "Blocks the check.",
      "Attacks the bishop on b3, which has no safe square.",
    ]);
    expect(happened("6k1/8/8/2pp4/8/1B6/P1P5/6K1 b - - 0 1", "c5", "c4")).toEqual([
      "Now threatens to win the bishop on b3.",
    ]);
  });

  it("blames a move that walks into a fork", () => {
    const { text } = explain(
      "4k3/8/8/8/3n4/8/7P/R3K3 w - - 0 1",
      "h2",
      "h3",
      "blunder",
      "a1d1",
      cp(0, "a1d1"),
      cp(-500, "d4c2", "e1d2", "c2a1"),
    );
    expect(text.tag).toBe("fork");
    expect(text.happened).toContain(
      "This allows Nc2+: it forks the king and the rook with the knight.",
    );
  });

  it("points at a fork that was missed", () => {
    const { text } = explain(
      "r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1",
      "e1",
      "e2",
      "mistake",
      "d5c7",
      cp(500, "d5c7", "e8d7", "c7a8"),
      cp(0, "a8a5"),
    );
    expect(text.tag).toBe("fork");
    expect(text.happened).toContain("This misses a fork.");
    expect(text.better).toContain("It forks the king and the rook with the knight.");
  });

  it("does not blame a fork the engine's line does not profit from", () => {
    // Same fork, but the engine's line wins nothing with it.
    const { text } = explain(
      "r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1",
      "e1",
      "e2",
      "inaccuracy",
      "d5c7",
      cp(0, "d5c7", "e8d7"),
      cp(0, "a8a5"),
    );
    expect(text.tag).toBeNull();
  });
});

describe("threats by a piece that will be taken", () => {
  it("are not mentioned", () => {
    // After Nxb3 the knight attacks a1 and c1, but axb3 simply takes it.
    const fen = "r1bqkb1r/5p1p/2p2np1/pp1pp3/3nP3/1B1Q4/PPPP1PPP/RNB2KNR b kq - 1 10";
    const { text } = explain(fen, "d4", "b3", "good", "a5a4", cp(-300, "a5a4"), cp(-250, "a2b3"));
    expect(text.happened).toEqual(["Captures the bishop on b3."]);
  });
});

describe("defenders and threats", () => {
  it("points at a defender that could be taken first", () => {
    // Bxf6 gxf6 Bxd5: the knight on f6 was the only guard of d5.
    const { text } = explain(
      "6k1/6pp/5n2/3n4/7B/8/P5B1/6K1 w - - 0 1",
      "a2",
      "a3",
      "mistake",
      "h4f6",
      cp(300, "h4f6", "g7f6", "g2d5"),
      cp(0, "h7h6"),
    );
    expect(text.tag).toBe("remove-defender");
    expect(text.happened).toContain("This misses the chance to take a defender first.");
    expect(text.better).toContain("It takes the knight that was guarding the knight on d5.");
  });

  it("points at a defender with two jobs", () => {
    // The rook on d8 guards both b8 and d5: Bxb8 Rxb8 Bxd5.
    const { text } = explain(
      "1b1r4/6kp/6p1/3n4/8/8/P5BB/6K1 w - - 0 1",
      "a2",
      "a3",
      "mistake",
      "h2b8",
      cp(300, "h2b8", "d8b8", "g2d5"),
      cp(0, "h7h6"),
    );
    expect(text.tag).toBe("overloaded");
    expect(text.better).toContain(
      "It takes the bishop on b8: the rook cannot guard both it and the knight on d5.",
    );
  });

  it("says when a defender is pinned", () => {
    // The knight on e7 cannot take back on d5: it is pinned by the rook.
    const { text } = explain(
      "4k3/4n2p/8/3b4/8/8/6B1/4R1K1 w - - 0 1",
      "e1",
      "e2",
      "mistake",
      "g2d5",
      cp(300, "g2d5"),
      cp(0, "d5g2"),
    );
    expect(text.tag).toBe("pinned-defender");
    expect(text.happened).toContain(
      "The bishop on d5 could have been won: the knight that seems to guard it is pinned.",
    );
  });

  it("names an attack on a pinned piece", () => {
    const { text } = explain(
      "4k3/1p6/2n5/1B6/3P4/8/8/4K3 w - - 0 1",
      "d4",
      "d5",
      "best",
      "d4d5",
      cp(300, "d4d5"),
      cp(300),
    );
    expect(text.happened).toEqual([
      "Attacks the knight on c6, which is pinned and cannot move away.",
    ]);
  });

  describe("after a capture on c3", () => {
    const previous = playMove("4k3/8/8/8/1b6/2N5/1P6/5RK1 b - - 0 1", "b4", "c3")!;
    const run = (from: string, to: string, moveClass: MoveClass, after: PositionEval) => {
      const explanation = explainMove({
        fenBefore: previous.fen,
        move: playMove(previous.fen, from, to)!,
        previous,
        report: { class: moveClass, loss: 0.1, best: "f1e1" },
        evalBefore: cp(100, "f1e1", "e8f8", "b2c3"),
        evalAfter: after,
      })!;
      return describeMove(previous.fen, explanation);
    };

    it("says that taking back could wait", () => {
      const text = run("b2", "c3", "inaccuracy", cp(50, "e8e7"));
      expect(text.tag).toBe("intermezzo");
      expect(text.happened).toContain(
        "Taking back at once was not necessary: Re1+ first was stronger.",
      );
    });

    it("praises an in-between move", () => {
      const text = run("f1", "e1", "best", cp(100, "e8f8", "b2c3"));
      expect(text.happened).toContain("An in-between move: the capture on c3 can wait.");
    });
  });

  it("compares the way an attack was answered", () => {
    const { text } = explain(
      "4r1k1/8/8/8/4N3/8/3P4/6K1 w - - 0 1",
      "d2",
      "d3",
      "inaccuracy",
      "e4c3",
      cp(0, "e4c3"),
      cp(-60, "g8f8"),
    );
    expect(text.tag).toBe("answer-threat");
    expect(text.happened).toContain(
      "The knight on e4 was under attack. This answers by defending it; moving it away was the better way.",
    );
  });

  it("warns about an active move with a strong answer", () => {
    const { text } = explain(
      "6k1/1b3ppp/4q3/8/8/7P/5PP1/R5K1 w - - 0 1",
      "a1",
      "a7",
      "mistake",
      "a1e1",
      cp(0, "a1e1"),
      cp(-150, "e6e1", "g1h2", "e1f2"),
    );
    expect(text.tag).toBe("temptation");
    expect(text.happened).toContain("This looks active, but Qe1+ is a strong answer.");
  });
});

describe("king safety", () => {
  it("names a back-rank mate that was missed", () => {
    const { text } = explain(
      "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
      "h2",
      "h3",
      "blunder",
      "e1e8",
      mate(1, "e1e8"),
      cp(500, "h7h6"),
    );
    expect(text.tag).toBe("back-rank");
    expect(text.happened).toContain(
      "There was a checkmate in 1 on the back rank: their king had no square to escape to.",
    );
  });

  it("blames a rook that leaves the back rank", () => {
    const { text } = explain(
      "4r1k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
      "d1",
      "d7",
      "blunder",
      "g1f1",
      cp(0, "g1f1"),
      mate(-1, "e8e1"),
    );
    expect(text.tag).toBe("left-back-rank");
    expect(text.happened).toContain(
      "The rook leaves the back rank, and that allows checkmate in 1 there.",
    );
  });

  it("says when an escape square would have saved the king", () => {
    const fen = "4r1k1/5ppp/8/8/1B6/8/5PPP/6K1 w - - 0 1";
    const luft = explain(fen, "b4", "c5", "blunder", "h2h3", cp(300, "h2h3"), mate(-1, "e8e1"));
    expect(luft.text.tag).toBe("luft");
    const plain = explain(fen, "b4", "c5", "blunder", "b4a5", cp(300, "b4a5"), mate(-1, "e8e1"));
    expect(plain.text.tag).toBe("back-rank");
  });

  it("praises a pawn move that makes an escape square", () => {
    const { text } = explain(
      "4r1k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1",
      "h2",
      "h3",
      "best",
      "h2h3",
      cp(-500, "h2h3"),
      cp(-500, "e8e1", "g1h2"),
    );
    expect(text.happened).toEqual(["Gives the king an escape square."]);
  });

  it("names a mate that lures the defender away", () => {
    // Qg4 Nxg4 Re8#: the knight was guarding e8.
    const { text } = explain(
      "6k1/5ppp/5n2/8/8/8/8/3QR1K1 w - - 0 1",
      "g1",
      "h1",
      "blunder",
      "d1g4",
      mate(2, "d1g4", "f6g4", "e1e8"),
      cp(300, "h7h6"),
    );
    expect(text.tag).toBe("lure-defender");
    expect(text.happened).toContain(
      "There was a checkmate in 2: a sacrifice pulls away the knight that was stopping it.",
    );
  });

  it("names a sacrifice on the pawns around the king", () => {
    // Qxh7+ Kxh7 Rh1#
    const { text } = explain(
      "6rk/6pp/8/5P1Q/8/8/8/1K2R3 w - - 0 1",
      "b1",
      "a1",
      "blunder",
      "h5h7",
      mate(2, "h5h7", "h8h7", "e1h1"),
      cp(500, "g7g6"),
    );
    expect(text.tag).toBe("pawn-cover-sac");
    expect(text.happened).toContain(
      "There was a checkmate in 2, starting by giving up the queen for a pawn next to the king.",
    );
  });

  it("warns about pushing a pawn in front of the king", () => {
    const { text } = explain(
      "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
      "g2",
      "g4",
      "inaccuracy",
      "d1d7",
      cp(50, "d1d7"),
      cp(0, "g8f8"),
    );
    expect(text.tag).toBe("king-shield-pawn");
  });

  it("points at a king left in the middle", () => {
    const fen = "4k3/4b3/2p5/3p4/4P3/8/8/4R1K1 w - - 0 20";
    const explanation = explainMove({
      fenBefore: fen,
      move: playMove(fen, "g1", "h1")!,
      report: { class: "inaccuracy", loss: 0.12, best: "e4d5" },
      evalBefore: cp(80, "e4d5", "c6d5"),
      evalAfter: cp(20, "d5e4"),
      phase: "middlegame",
    })!;
    expect(describeMove(fen, explanation).tag).toBe("king-in-center");
  });
});

describe("strategy", () => {
  const quiet = (fen: string, from: string, to: string, best: string, reply = "g8f8") =>
    explain(fen, from, to, "inaccuracy", best, cp(60, best), cp(0, reply)).text;
  const good = (fen: string, from: string, to: string) =>
    explain(fen, from, to, "best", from + to, cp(60, from + to), cp(60)).text.happened;

  it("points at a broken pawn structure", () => {
    const text = quiet("6k1/8/8/1p6/2PP4/1P6/8/6K1 w - - 0 1", "c4", "b5", "c4c5");
    expect(text.tag).toBe("pawn-structure");
    expect(text.happened).toContain("This leaves doubled pawns on the b-file.");
  });

  it("says to trade pieces when ahead", () => {
    const text = quiet("3r2k1/4b3/8/8/8/2N5/8/R2R2K1 w - - 0 1", "a1", "b1", "d1d8");
    expect(text.tag).toBe("trade-when-ahead");
    expect(text.happened).toContain(
      "This side is well ahead in material, and the engine trades pieces here: each trade makes the lead count for more.",
    );
  });

  it("knows where rooks belong", () => {
    const open = "6k1/p4ppp/8/8/8/8/P4PPP/R5K1 w - - 0 1";
    const file = quiet(open, "a2", "a3", "a1d1");
    expect(file.tag).toBe("open-file");
    expect(file.happened).toContain("The d-file is open, and the engine's move puts a rook on it.");
    expect(good(open, "a1", "d1")).toEqual(["Threatens checkmate on the next move.", "Puts the rook on the open d-file."]);

    const seventh = "6k1/p4ppp/8/8/8/8/P4PPP/3R2K1 w - - 0 1";
    expect(quiet(seventh, "a2", "a3", "d1d7").tag).toBe("seventh-rank");
    expect(good(seventh, "d1", "d7")).toContain("Puts the rook on the seventh rank.");
  });

  it("knows a strong square for a knight", () => {
    const fen = "6k1/p4ppp/8/8/4P3/2N5/P4PPP/6K1 w - - 0 1";
    const text = quiet(fen, "a2", "a3", "c3d5");
    expect(text.tag).toBe("outpost");
    expect(good(fen, "c3", "d5")).toEqual([
      "Puts the knight on a strong square: no pawn can chase it away.",
    ]);
    // With a black pawn on c7 the knight can be chased by ...c6.
    expect(quiet("6k1/p1p2ppp/8/8/4P3/2N5/P4PPP/6K1 w - - 0 1", "a2", "a3", "c3d5").tag).toBeNull();
  });

  it("blames a queen that goes pawn hunting in the opening", () => {
    const fen = "rn1qkbnr/ppp1pppp/8/3p1b2/3P4/1Q6/PPP1PPPP/RNB1KBNR w KQkq - 0 3";
    const explanation = explainMove({
      fenBefore: fen,
      move: playMove(fen, "b3", "b7")!,
      report: { class: "inaccuracy", loss: 0.12, best: "g1f3" },
      evalBefore: cp(30, "g1f3"),
      evalAfter: cp(-40, "b8d7"),
      phase: "opening",
    })!;
    const text = describeMove(fen, explanation);
    expect(text.tag).toBe("pawn-grab");
    expect(text.happened).toContain(
      "The queen goes off to take a pawn on the wing while four knights and bishops are still at home.",
    );
  });
});

describe("a famous finish", () => {
  it("names the queen sacrifice that lures the knight away", () => {
    // Morphy's Opera game: 16. Qb8+ Nxb8 17. Rd8#
    const fen = "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16";
    const { text } = explain(fen, "b3", "b8", "best", "b3b8", mate(2, "b3b8", "d7b8", "d1d8"), mate(1, "d7b8", "d1d8"));
    expect(text.happened).toEqual([
      "Gives check.",
      "A sacrifice that pulls away the knight that was stopping the mate: checkmate follows.",
    ]);
  });
});

describe("sentences checked on long games", () => {
  it("does not call a piece defended when its attacker was just taken", () => {
    // The queen on b3 attacked both the bishop and the pawn that takes it.
    const fen = "4k3/8/8/8/2B5/1q6/P7/4K3 w - - 0 1";
    const { text } = explain(fen, "a2", "b3", "best", "a2b3", cp(900, "a2b3"), cp(900, "e8e7"));
    expect(text.happened).toEqual(["Captures the queen on b3."]);
  });

  it("says how a check was answered, and claims no old threat as new", () => {
    // White could not take the knight while in check; that is not a new threat.
    const fen = "4r1k1/n7/8/8/8/8/8/R3K3 w - - 0 1";
    const { text } = explain(fen, "e1", "d1", "best", "e1d1", cp(300, "e1d1"), cp(300, "a7c6"));
    expect(text.happened).toEqual(["Moves the king out of check."]);
  });

  it("treats any checkmate as the best move", () => {
    const fen = "6k1/5ppp/8/8/8/8/8/R3R1K1 w - - 0 1";
    const move = playMove(fen, "a1", "a8");
    if (!move) throw new Error("illegal test move");
    expect(classifyMove(mate(1, "e1e8"), mate(0), move, fen)?.class).toBe("best");
    const { explanation } = explain(fen, "a1", "a8", "good", "e1e8", mate(1, "e1e8"), mate(0));
    expect(explanation.better).toBeNull();
  });

  it("does not talk about lost material after a forced move in a lost game", () => {
    const fen = "4k3/8/8/3p4/8/2N5/8/4K3 w - - 0 1";
    const lost = explain(fen, "c3", "e4", "best", "c3e4", cp(-300, "c3e4", "d5e4"), cp(-300, "d5e4"));
    expect(lost.explanation.consequence).toBeNull();
    expect(lost.text.happened).toEqual(["A quiet move."]);
  });

  it("calls a sound move that leaves the piece to be taken a sacrifice", () => {
    const fen = "4k3/8/8/3p4/8/2N5/8/4K3 w - - 0 1";
    const { text } = explain(fen, "c3", "e4", "best", "c3e4", cp(500, "c3e4", "e8e7"), cp(500, "e8e7"));
    expect(text.happened).toEqual(["A sacrifice: the knight can be taken here."]);
  });

  it("only says the better move wins material when the engine's score agrees", () => {
    const fen = "4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1";
    const line = ["e1e2", "e8e7", "e4d5"];
    const agreed = explain(fen, "e1", "d1", "inaccuracy", "e1e2", cp(200, ...line), cp(0, "e8e7"));
    expect(agreed.text.better).toContain("It wins a pawn.");
    const doubtful = explain(fen, "e1", "d1", "inaccuracy", "e1e2", cp(0, ...line), cp(0, "e8e7"));
    expect(doubtful.text.better).not.toContain("It wins a pawn.");
  });

  it("keeps calling it the opening while one side has barely developed", () => {
    // Byrne - Fischer 1956 after 6. Qb3: Black still has five pieces at home.
    const fen = "rnbq1rk1/ppp1ppbp/5np1/3p4/2PP1B2/1QN2N2/PP2PPPP/R3KB1R b KQ - 3 6";
    expect(phasesOf([fen])).toEqual(["opening"]);
  });
});

describe("tablebase", () => {
  it("counts the pieces and knows what it covers", () => {
    expect(menOf(START_FEN)).toBe(32);
    expect(inTablebase(START_FEN)).toBe(false);
    expect(inTablebase("4k3/6KP/8/8/8/8/7p/8 w - - 0 1")).toBe(true);
  });

  it("reads the server's answer from the mover's side", () => {
    const table = parseTablebase({
      category: "win",
      dtm: 17,
      moves: [
        { uci: "h7h8q", category: "loss", dtm: -16 },
        { uci: "g7g8", category: "draw", dtm: 0 },
        { uci: "g7h6", category: "cursed-win", dtm: null },
        { uci: "g7f6", category: "unknown", dtm: null },
      ],
    });
    expect(table?.result).toBe("win");
    expect(table?.moves.h7h8q).toEqual({ result: "win", mateIn: 17 });
    expect(table?.moves.g7g8).toEqual({ result: "draw", mateIn: null });
    // A win the fifty-move rule takes away is a draw, for both sides.
    expect(table?.moves.g7h6.result).toBe("draw");
    expect(table?.moves.g7f6.result).toBeNull();
    expect(parseTablebase({ error: "nope" })).toBeNull();
  });
});

describe("endgame", () => {
  /** A made-up tablebase answer: the result, then each move's result. */
  const table = (result: Wdl, moves: Record<string, Wdl>, mateIn: Record<string, number> = {}): Tablebase => ({
    result,
    mateIn: mateIn[""] ?? null,
    moves: Object.fromEntries(
      Object.entries(moves).map(([uci, wdl]) => [uci, { result: wdl, mateIn: mateIn[uci] ?? null }]),
    ),
  });
  const explainWith = (
    fen: string,
    from: string,
    to: string,
    moveClass: MoveClass,
    best: string,
    before: PositionEval,
    after: PositionEval,
    tablebase: Tablebase | null,
  ) => {
    const move = playMove(fen, from, to);
    if (!move) throw new Error("illegal test move");
    const explanation = explainMove({
      fenBefore: fen,
      move,
      report: { class: moveClass, loss: 0, best },
      evalBefore: before,
      evalAfter: after,
      tablebase,
    });
    if (!explanation) throw new Error("no explanation");
    return { explanation, text: describeMove(fen, explanation) };
  };

  it("knows which pieces can give checkmate", () => {
    expect(canMate("4k3/8/8/8/8/8/8/4KB2 w - - 0 1", "white")).toBe(false);
    expect(canMate("4k3/8/8/8/8/8/8/3NKN2 w - - 0 1", "white")).toBe(false);
    expect(canMate("4k3/8/8/8/8/8/8/3NKB2 w - - 0 1", "white")).toBe(true);
    expect(canMate("4k3/8/8/8/8/8/4P3/4K3 w - - 0 1", "white")).toBe(true);
  });

  it("names a stalemate that throws away a won game", () => {
    // Qc7 leaves the king on a8 without a move and not in check.
    const fen = "k7/8/1K6/8/8/8/2Q5/8 w - - 0 1";
    const { text } = explainWith(fen, "c2", "c7", "blunder", "c2c8", mate(1, "c2c8"), cp(0), null);
    expect(text.tag).toBe("stalemate-aware");
    expect(text.happened).toContain(
      "This is stalemate: their king is not in check but has no legal move, so a won game ends in a draw.",
    );
  });

  it("says when the last pawn goes and the win with it", () => {
    // The bishop steps away and the king takes the only pawn.
    const fen = "8/8/8/8/8/2k5/1P6/2B4K w - - 0 1";
    const { text } = explainWith(
      fen,
      "c1",
      "h6",
      "good",
      "h1g2",
      cp(300, "h1g2"),
      cp(0, "c3b2"),
      table("win", { c1h6: "draw", h1g2: "win" }),
    );
    expect(text.tag).toBe("insufficient-material");
    expect(text.alternative).toBe(false);
  });

  it("names a trade into an ending with a worse result", () => {
    // Rook takes rook, king takes back: the pawn ending is only a draw.
    const fen = "8/8/4k3/3r4/8/3R4/4P3/4K3 w - - 0 1";
    const { text } = explainWith(
      fen,
      "d3",
      "d5",
      "inaccuracy",
      "d3a3",
      cp(200, "d3a3"),
      cp(0, "e6d5"),
      table("win", { d3d5: "draw", d3a3: "win" }),
    );
    expect(text.tag).toBe("liquidation");
    expect(text.happened).toContain(
      "This trade changes the result for certain: the ending was a win and is now a draw.",
    );
  });

  it("gives the tablebase's verdict when nothing more specific fits", () => {
    const fen = "8/8/8/4k3/8/3K4/4P3/8 w - - 0 1";
    const { text, explanation } = explainWith(
      fen,
      "e2",
      "e4",
      "good",
      "d3e3",
      cp(150, "d3e3"),
      cp(100, "e5e6"),
      table("win", { e2e4: "draw", d3e3: "win" }),
    );
    expect(explanation.weak).toBe(true);
    expect(text.happened).toContain(
      "The endgame tablebase is certain: this position was a win and is now a draw.",
    );
    expect(text.happened).not.toContain(
      "The engine prefers another move here, but there is no simple reason to point at yet.",
    );
  });

  it("says a held position could be drawn", () => {
    const fen = "8/8/8/8/4k3/8/4p3/4K3 b - - 0 1";
    // Black to move in a made-up case: Kd3 holds, Kf3 loses.
    const { text } = explainWith(
      fen,
      "e4",
      "f3",
      "good",
      "e4d3",
      cp(0, "e4d3"),
      cp(0, "e1e2"),
      table("draw", { e4f3: "loss", e4d3: "draw" }),
    );
    expect(text.tag).toBe("draw-resource");
    expect(text.happened).toContain("This position could still be held: Kd3 draws, and now it is lost.");
  });

  it("notices a basic mate played the slow way", () => {
    const fen = "8/8/8/4k3/8/8/8/R3K3 w - - 0 1";
    const slow = explainWith(
      fen,
      "a1",
      "a2",
      "good",
      "a1a4",
      mate(12, "a1a4"),
      mate(-15, "e5e4"),
      table("win", { a1a2: "win", a1a4: "win" }, { "": 23, a1a2: 31, a1a4: 23 }),
    );
    expect(slow.text.tag).toBe("basic-mates");
    expect(slow.text.happened).toContain(
      "This still wins, but checkmate is now about 4 moves further away than it had to be.",
    );
    const fast = explainWith(
      fen,
      "a1",
      "a4",
      "best",
      "a1a4",
      mate(12, "a1a4"),
      mate(-11, "e5d5"),
      table("win", { a1a2: "win", a1a4: "win" }, { "": 23, a1a2: 31, a1a4: 23 }),
    );
    expect(fast.text.tag).toBeNull();
  });
});

describe("king and pawn endings", () => {
  const ending = (
    fen: string,
    from: string,
    to: string,
    best: string,
    options: { phase?: Phase; tablebase?: Tablebase; moveClass?: MoveClass; reply?: string } = {},
  ) => {
    const move = playMove(fen, from, to);
    if (!move) throw new Error("illegal test move");
    const explanation = explainMove({
      fenBefore: fen,
      move,
      report: { class: options.moveClass ?? "mistake", loss: 0.25, best },
      evalBefore: cp(0, best),
      evalAfter: options.reply ? cp(0, options.reply) : cp(0),
      phase: options.phase ?? "endgame",
      tablebase: options.tablebase,
    });
    if (!explanation) throw new Error("no explanation");
    return describeMove(fen, explanation);
  };

  it("knows the square of the pawn", () => {
    // Pawn on a5 needs three moves; the king must be within three of a8.
    expect(catches("8/8/3k4/P7/8/8/8/7K w - - 0 1", "a5", "white")).toBe(true);
    expect(catches("8/8/8/P4k2/8/8/8/7K w - - 0 1", "a5", "white")).toBe(false);
    // With the move, the king may start one step further away.
    expect(catches("8/8/8/P3k3/8/8/8/7K b - - 0 1", "a5", "white")).toBe(true);
    // A pawn on its starting square takes two steps at once.
    expect(catches("8/8/8/8/8/5k2/P7/7K w - - 0 1", "a2", "white")).toBe(true);
    expect(catches("8/8/8/8/8/6k1/P7/7K w - - 0 1", "a2", "white")).toBe(false);
  });

  it("knows key squares, passed pawns and the opposition", () => {
    expect(keySquares("e3", "white")).toEqual(["d5", "e5", "f5"]);
    expect(keySquares("e5", "white")).toEqual(["d6", "e6", "f6", "d7", "e7", "f7"]);
    expect(keySquares("d6", "black")).toEqual(["c4", "d4", "e4"]);
    expect(keySquares("a4", "white")).toEqual([]);
    expect(isPassed("4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1", "e4", "white")).toBe(false);
    expect(isPassed("4k3/8/8/8/4P3/3p4/8/4K3 w - - 0 1", "e4", "white")).toBe(true);
    expect(inOpposition("8/8/8/4k3/8/4K3/8/8 w - - 0 1")).toBe(true);
    expect(inOpposition("8/8/8/4k3/8/3K4/8/8 w - - 0 1")).toBe(false);
  });

  it("says the king must go before the pawn", () => {
    const text = ending("4k3/8/8/8/8/8/4P3/4K3 w - - 0 1", "e2", "e4", "e1d2");
    expect(text.tag).toBe("king-before-pawn");
  });

  it("names the key square the king could reach", () => {
    const text = ending("4k3/8/8/8/3K4/4P3/8/8 w - - 0 1", "d4", "c4", "d4e5");
    expect(text.tag).toBe("key-squares");
    expect(text.happened).toContain(
      "The king could reach e5, a key square: with the king there, the pawn cannot be stopped.",
    );
  });

  it("names the opposition, and praises taking it", () => {
    const fen = "8/8/8/4k3/8/3K4/4P3/8 w - - 0 1";
    expect(ending(fen, "e2", "e4", "d3e3").tag).toBe("opposition");
    const good = ending(fen, "d3", "e3", "d3e3", { moveClass: "best" });
    expect(good.tag).toBeNull();
    expect(good.happened).toEqual(["Takes the opposition: their king has to give way."]);
  });

  it("names a king that leaves the square of the pawn, and a pawn that could run", () => {
    const left = ending("8/8/8/P3k3/8/8/8/7K b - - 0 1", "e5", "f5", "e5d6");
    expect(left.tag).toBe("pawn-square");
    expect(left.happened).toContain(
      "The king steps out of the square of the pawn on a5 and can no longer catch it.",
    );
    const unused = ending("8/8/8/P4k2/8/8/8/7K w - - 0 1", "h1", "g1", "a5a6");
    expect(unused.tag).toBe("pawn-square");
    expect(unused.happened).toContain(
      "Their king is outside the square of the pawn on a5: the pawn could simply run.",
    );
  });

  it("names a trade down to a rook pawn only when the tablebase confirms it", () => {
    // Pawn takes pawn, king takes back: only the a-pawn is left.
    const fen = "8/8/2k5/1p6/2P5/8/P7/3K4 w - - 0 1";
    const draw: Tablebase = {
      result: "win",
      mateIn: null,
      moves: { c4b5: { result: "draw", mateIn: null }, d1c2: { result: "win", mateIn: null } },
    };
    const confirmed = ending(fen, "c4", "b5", "d1c2", { tablebase: draw, reply: "c6b5" });
    expect(confirmed.tag).toBe("rook-pawn-draw");
    expect(ending(fen, "c4", "b5", "d1c2", { reply: "c6b5" }).tag).not.toBe("rook-pawn-draw");
  });

  it("says a passed pawn should be pushed, in any endgame", () => {
    const fen = "4k3/7r/8/8/3P4/8/8/R3K3 w - - 0 1";
    const text = ending(fen, "a1", "a2", "d4d5");
    expect(text.tag).toBe("passed-pawn");
    expect(text.happened).toContain("The passed pawn on d4 could have advanced safely.");
    expect(ending(fen, "d4", "d5", "d4d5", { moveClass: "best" }).happened).toEqual([
      "Pushes the passed pawn.",
    ]);
    // Not an endgame yet: no such remark.
    expect(ending(fen, "a1", "a2", "d4d5", { phase: "middlegame" }).tag).toBeNull();
  });

  it("says the king should come out, and praises it when it does", () => {
    const fen = "6k1/5ppp/8/8/8/8/r4PPP/1R4K1 w - - 0 1";
    expect(ending(fen, "h2", "h3", "g1f1").tag).toBe("passive-king");
    expect(ending(fen, "g1", "f1", "g1f1", { moveClass: "best" }).happened).toEqual([
      "Brings the king towards the centre.",
    ]);
  });

  it("starts the endgame sooner once the queens are off", () => {
    // Two rooks and two minor pieces each: eight pieces, no queens.
    const noQueens = "2r1r1k1/pp3ppp/2n1b3/8/8/2N1B3/PP3PPP/2R1R1K1 w - - 0 1";
    expect(phasesOf([noQueens])).toEqual(["endgame"]);
    const queens = "2rqr1k1/pp3ppp/2n5/8/8/2N5/PP3PPP/2RQR1K1 w - - 0 1";
    expect(phasesOf([queens])).toEqual(["middlegame"]);
  });
});

describe("the defender against a rook pawn", () => {
  it("is told to head for the corner when the tablebase says the draw is gone", () => {
    const fen = "8/8/4k3/1K6/P7/8/8/8 b - - 0 1";
    const move = playMove(fen, "e6", "d5");
    if (!move) throw new Error("illegal test move");
    const explanation = explainMove({
      fenBefore: fen,
      move,
      report: { class: "blunder", loss: 0.5, best: "e6d7" },
      evalBefore: cp(0, "e6d7"),
      evalAfter: cp(900, "a4a5"),
      phase: "endgame",
      tablebase: {
        result: "draw",
        mateIn: null,
        moves: { e6d5: { result: "loss", mateIn: null }, e6d7: { result: "draw", mateIn: null } },
      },
    });
    if (!explanation) throw new Error("no explanation");
    const text = describeMove(fen, explanation);
    expect(text.tag).toBe("rook-pawn-draw");
    // No praise for "taking the opposition" in front of the criticism.
    expect(text.happened).toEqual([
      "Against a rook pawn the king belongs in the corner where it promotes; the engine's move heads there.",
      "The endgame tablebase is certain: this position was a draw and is now a loss.",
    ]);
  });
});

describe("rook and bishop endings", () => {
  const ending = (
    fen: string,
    from: string,
    to: string,
    best: string,
    options: { phase?: Phase; tablebase?: Tablebase; moveClass?: MoveClass; reply?: string } = {},
  ) => {
    const move = playMove(fen, from, to);
    if (!move) throw new Error("illegal test move");
    const explanation = explainMove({
      fenBefore: fen,
      move,
      report: { class: options.moveClass ?? "mistake", loss: 0.25, best },
      evalBefore: cp(0, best),
      evalAfter: options.reply ? cp(0, options.reply) : cp(0),
      phase: options.phase ?? "endgame",
      tablebase: options.tablebase,
    });
    if (!explanation) throw new Error("no explanation");
    return describeMove(fen, explanation);
  };

  it("knows the shapes", () => {
    // Light bishop, h-pawn: h8 is dark.
    expect(wrongBishop("8/6k1/8/7P/8/3B1K1P/8/8 w - - 0 1", "white")).toBe(true);
    expect(wrongBishop("8/6k1/8/7P/8/4BK1P/8/8 w - - 0 1", "white")).toBe(false);
    expect(wrongBishop("8/6k1/8/7P/6P1/3B1K2/8/8 w - - 0 1", "white")).toBe(false);
    expect(oppositeBishops("6k1/p5pp/5b2/8/8/3B4/PP4PP/6K1 w - - 0 1")).toBe(true);
    expect(oppositeBishops("6k1/p5pp/4b3/8/8/3B4/PP4PP/6K1 w - - 0 1")).toBe(false);
    expect(rookBehindPasser("4k3/6r1/8/P7/8/8/8/R3K3 w - - 0 1", "white")).toBe("a5");
    expect(rookBehindPasser("4k3/6r1/R7/P7/8/8/8/4K3 w - - 0 1", "white")).toBeNull();
    expect(cutsOff("r7/4k3/8/8/1P6/1K6/8/3R4 w - - 0 1", "white")).toEqual({ line: "d-file", square: "b4" });
    expect(cutsOff("r7/5k2/8/8/1P6/1K6/8/3R4 w - - 0 1", "white")).toBeNull();
    expect(rookReach("6k1/5ppp/8/8/8/6P1/Pr3PKP/R7 w - - 0 1", "a1")).toBe(7);
  });

  it("names the wrong bishop only when the tablebase confirms it", () => {
    const fen = "8/6k1/8/7p/6P1/3B1K1P/8/8 w - - 0 1";
    const table: Tablebase = {
      result: "win",
      mateIn: null,
      moves: { g4h5: { result: "draw", mateIn: null }, g4g5: { result: "win", mateIn: null } },
    };
    const text = ending(fen, "g4", "h5", "g4g5", { tablebase: table });
    expect(text.tag).toBe("wrong-bishop");
    expect(ending(fen, "g4", "h5", "g4g5").tag).not.toBe("wrong-bishop");
  });

  it("names a trade into bishops of opposite colours", () => {
    const fen = "6k1/p3b1pp/5n2/8/4N3/3B4/PP4PP/6K1 w - - 0 1";
    const text = ending(fen, "e4", "f6", "g1f2", { reply: "e7f6" });
    expect(text.tag).toBe("opposite-bishops");
  });

  it("says the rook belongs behind the passed pawn, and praises it there", () => {
    const fen = "4k3/6r1/8/P7/8/8/4K3/7R w - - 0 1";
    const text = ending(fen, "h1", "h2", "h1a1");
    expect(text.tag).toBe("rook-behind-passer");
    expect(text.happened).toContain(
      "The rook belongs behind the passed pawn on a5: there it gains room as the pawn advances.",
    );
    expect(ending(fen, "h1", "a1", "h1a1", { moveClass: "best" }).happened).toEqual([
      "Puts the rook behind the passed pawn.",
    ]);
    // Not in the middlegame.
    expect(ending(fen, "h1", "h2", "h1a1", { phase: "middlegame" }).tag).toBeNull();
  });

  it("says the king could be cut off, and praises the cut", () => {
    const fen = "r7/4k3/8/8/1P6/1K6/8/7R w - - 0 1";
    const text = ending(fen, "h1", "h2", "h1d1");
    expect(text.tag).toBe("cut-off-king");
    expect(text.happened).toContain(
      "The engine's rook cuts their king off along the d-file, away from the pawn on b4. This move lets the king come closer.",
    );
    expect(ending(fen, "h1", "d1", "h1d1", { moveClass: "best" }).happened).toEqual([
      "Cuts their king off along the d-file.",
    ]);
  });

  it("says a rook that steps back to guard a pawn is passive", () => {
    const fen = "3r4/p4pk1/R5p1/7p/4P2P/6P1/5PK1/8 b - - 0 1";
    expect(ending(fen, "d8", "a8", "d8d2").tag).toBe("active-rook");
    // Guarding from an open square is not passive.
    expect(ending(fen, "d8", "d7", "d8d2").tag).not.toBe("active-rook");
    // Nor is it a lesson in activity when the engine guards the pawn too.
    expect(ending(fen, "d8", "a8", "d8d7").tag).not.toBe("active-rook");
  });
});
