import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { firstGame, gameFromPgn, parsePgn, pgnDate } from "./pgn";

const SCHOLARS_MATE = `[Event "Casual game"]
[White "Alice"]
[Black "Bob"]
[WhiteElo "1500"]
[BlackElo "?"]
[UTCDate "2026.12.22"]
[UTCTime "19:52:22"]
[TimeControl "300+3"]
[Result "1-0"]

1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0`;

describe("parsePgn", () => {
  it("reads headers, moves and result", () => {
    const parsed = parsePgn(SCHOLARS_MATE);
    if (!parsed.ok) throw new Error(parsed.error);
    expect(parsed.moves.map((move) => move.san)).toEqual([
      "e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6", "Qxf7#",
    ]);
    expect(parsed.result).toBe("1-0");
    expect(parsed.headers.White).toBe("Alice");
    expect(parsed.headers.BlackElo).toBeUndefined(); // "?" is dropped
    expect(parsed.moves[0]).toMatchObject({ from: "e2", to: "e4" });
    expect(parsed.moves.at(-1)!.fen.startsWith("r1bqkb1r/pppp1Qpp")).toBe(true);
  });

  it("accepts moves without any headers", () => {
    const parsed = parsePgn("1. d4 d5 2. c4");
    expect(parsed.ok && parsed.moves.length).toBe(3);
    expect(parsed.ok && parsed.result).toBe("*");
  });

  it("ignores clock comments like the ones chess.com adds", () => {
    const parsed = parsePgn(
      "1. d4 {[%clk 0:03:00]} 1... d5 {[%clk 0:02:59.1]} 2. Bf4 {[%clk 0:02:58]} 1/2-1/2",
    );
    expect(parsed.ok && parsed.moves.map((move) => move.san)).toEqual(["d4", "d5", "Bf4"]);
  });

  it("starts from the given position when the PGN has a FEN header", () => {
    const fen = "8/P7/8/8/8/8/8/k6K w - - 0 1";
    const parsed = parsePgn(`[SetUp "1"]\n[FEN "${fen}"]\n\n1. a8=Q+`);
    if (!parsed.ok) throw new Error(parsed.error);
    expect(parsed.startFen).toBe(fen);
    expect(parsed.moves[0].san).toBe("a8=Q+");
  });

  it("reports empty input", () => {
    expect(parsePgn("   \n ")).toEqual({ ok: false, error: "empty" });
  });

  it("reports an illegal move", () => {
    expect(parsePgn("1. e4 e5 2. Ke3")).toEqual({ ok: false, error: "invalid" });
  });

  it("reports text that is not PGN", () => {
    expect(parsePgn("hello world").ok).toBe(false);
  });

  it("reports a game with headers but no moves", () => {
    expect(parsePgn('[White "A"]\n[Black "B"]\n\n*')).toEqual({
      ok: false,
      error: "no-moves",
    });
  });

  it("rejects chess variants", () => {
    expect(parsePgn('[Variant "Chess960"]\n\n1. e4 e5')).toEqual({
      ok: false,
      error: "variant",
    });
  });
});

describe("firstGame", () => {
  it("keeps only the first of several games", () => {
    const two = `${SCHOLARS_MATE}\n\n[Event "Second"]\n[White "Carol"]\n\n1. d4 d5 *`;
    expect(firstGame(two)).toBe(SCHOLARS_MATE);
    const parsed = parsePgn(two);
    expect(parsed.ok && parsed.headers.White).toBe("Alice");
  });

  it("normalises Windows line endings", () => {
    expect(firstGame("1. e4 e5\r\n2. Nf3")).toBe("1. e4 e5\n2. Nf3");
  });
});

describe("pgnDate", () => {
  it("combines date and time as UTC", () => {
    expect(pgnDate("2026.12.22", "19:52:22")).toBe("2026-12-22T19:52:22.000Z");
  });

  it("works without a time", () => {
    expect(pgnDate("2026.12.22")).toBe("2026-12-22T00:00:00.000Z");
  });

  it("returns undefined for unknown dates", () => {
    expect(pgnDate("????.??.??")).toBeUndefined();
    expect(pgnDate(undefined)).toBeUndefined();
  });
});

describe("gameFromPgn", () => {
  it("builds a storable game", () => {
    const result = gameFromPgn(SCHOLARS_MATE);
    if (!result.ok) throw new Error(result.error);
    expect(result.game).toMatchObject({
      source: "pgn",
      white: { name: "Alice", rating: 1500 },
      black: { name: "Bob", rating: undefined },
      result: "1-0",
      playedAt: "2026-12-22T19:52:22.000Z",
      timeControl: "300+3",
    });
    expect(result.game.id).toMatch(/^pgn-[a-z0-9]+$/);
  });

  it("gives the same PGN the same id, and different PGN a different id", () => {
    const a = gameFromPgn(SCHOLARS_MATE);
    const b = gameFromPgn(`${SCHOLARS_MATE}\n`);
    const c = gameFromPgn("1. d4 d5");
    expect(a.ok && b.ok && a.game.id === b.game.id).toBe(true);
    expect(a.ok && c.ok && a.game.id !== c.game.id).toBe(true);
  });

  it("passes parse errors through", () => {
    expect(gameFromPgn("")).toEqual({ ok: false, error: "empty" });
  });
});

describe("pgnFromMoves", () => {
  it("writes a game that parsePgn reads back unchanged", async () => {
    const { pgnFromMoves } = await import("./pgn");
    const { playMove, START_FEN } = await import("./game");
    // Fool's mate: 1. f3 e5 2. g4 Qh4#
    const steps: [string, string][] = [["f2", "f3"], ["e7", "e5"], ["g2", "g4"], ["d8", "h4"]];
    let fen = START_FEN;
    const moves = steps.map(([from, to]) => {
      const move = playMove(fen, from, to)!;
      fen = move.fen;
      return move;
    });
    const pgn = pgnFromMoves(moves, { result: "0-1", playedAt: new Date("2026-12-24T09:30:15Z") });
    expect(pgn).toContain("1. f3 e5 2. g4 Qh4# 0-1");
    const parsed = parsePgn(pgn);
    expect(parsed.ok && parsed.moves.map((m) => m.san)).toEqual(["f3", "e5", "g4", "Qh4#"]);
    expect(parsed.ok && parsed.result).toBe("0-1");
    expect(parsed.ok && parsed.headers.UTCDate).toBe("2026.12.24");
  });

  it("numbers moves correctly when Black starts from a set-up position", async () => {
    const { pgnFromMoves } = await import("./pgn");
    const { playMove } = await import("./game");
    const startFen = "4k3/8/8/8/8/8/4P3/4K3 b - - 0 10";
    const first = playMove(startFen, "e8", "e7")!;
    const second = playMove(first.fen, "e2", "e4")!;
    const pgn = pgnFromMoves([first, second], { startFen });
    expect(pgn).toContain("10... Ke7 11. e4 *");
    const parsed = parsePgn(pgn);
    expect(parsed.ok && parsed.startFen).toBe(startFen);
  });
});

describe("gameEnd", () => {
  const end = async (pgn: string) => {
    const { gameEnd } = await import("./pgn");
    const parsed = parsePgn(pgn);
    if (!parsed.ok) throw new Error("bad test PGN");
    return gameEnd(parsed);
  };

  it("sees checkmate on the board", async () => {
    expect(await end('[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1')).toEqual({ reason: "checkmate", result: "0-1" });
  });
  it("reads Lichess 'Normal' with a winner as resignation", async () => {
    expect(await end('[Result "1-0"]\n[Termination "Normal"]\n\n1. e4 e5 1-0')).toEqual({ reason: "resignation", result: "1-0" });
  });
  it("reads time forfeits from both sites", async () => {
    expect((await end('[Result "1-0"]\n[Termination "Time forfeit"]\n\n1. e4 e5 1-0'))?.reason).toBe("time");
    expect((await end('[Result "0-1"]\n[Termination "Bob won on time"]\n\n1. e4 e5 0-1'))?.reason).toBe("time");
  });
  it("reads chess.com sentences", async () => {
    expect((await end('[Result "1-0"]\n[Termination "Alice won by resignation"]\n\n1. e4 e5 1-0'))?.reason).toBe("resignation");
    expect((await end('[Result "1/2-1/2"]\n[Termination "Game drawn by agreement"]\n\n1. e4 e5 1/2-1/2'))?.reason).toBe("agreement");
  });
  it("gives unknown without a Termination tag, and null without a result", async () => {
    expect((await end('[Result "1-0"]\n\n1. e4 e5 1-0'))?.reason).toBe("unknown");
    expect(await end("1. e4 e5 *")).toBeNull();
  });
});

describe("a game against the computer", () => {
  it("keeps the players' names and a resignation", async () => {
    const { gameEnd, gameFromPgn, parsePgn, pgnFromMoves } = await import("./pgn");
    const chess = new Chess();
    const moves = ["e4", "e5", "Nf3"].map((san) => {
      const move = chess.move(san);
      return { san: move.san, from: move.from, to: move.to, fen: move.after };
    });
    const pgn = pgnFromMoves(moves, {
      result: "1-0",
      white: "Computer (Casual)",
      black: "You",
      termination: "Black resigned",
    });
    const stored = gameFromPgn(pgn);
    expect(stored.ok && stored.game.white.name).toBe("Computer (Casual)");
    expect(stored.ok && stored.game.black.name).toBe("You");
    const parsed = parsePgn(pgn);
    expect(parsed.ok && gameEnd(parsed)).toEqual({ reason: "resignation", result: "1-0" });
  });
});

describe("help used against the computer", () => {
  it("is written to the PGN and read back", async () => {
    const { helpUsed, parsePgn, pgnFromMoves } = await import("./pgn");
    const move = new Chess().move("e4");
    const moves = [{ san: move.san, from: move.from, to: move.to, fen: move.after }];
    const withHelp = parsePgn(pgnFromMoves(moves, { help: { hints: 2, takeBacks: 0 } }));
    expect(withHelp.ok && helpUsed(withHelp.headers)).toEqual({ hints: 2, takeBacks: 0 });
    const without = parsePgn(pgnFromMoves(moves, { help: { hints: 0, takeBacks: 0 } }));
    expect(without.ok && helpUsed(without.headers)).toBeNull();
    expect(helpUsed({ Hints: "lots", TakeBacks: "-1" })).toBeNull();
  });
});
