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
