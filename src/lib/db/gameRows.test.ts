import { describe, expect, it } from "vitest";
import { isGameKey, rowToGame, validateGame, type GameRow } from "./gameRows";

const good = {
  id: "lichess-AbCd1234",
  source: "lichess",
  externalId: "AbCd1234",
  url: "https://lichess.org/AbCd1234",
  white: { name: "alice", rating: 1500 },
  black: { name: "bob" },
  result: "1-0",
  playedAt: "2026-12-01T10:00:00.000Z",
  timeControl: "300+0",
  speed: "blitz",
  userColor: "white",
  pgn: "1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0",
};

describe("validateGame", () => {
  it("accepts a well-formed game and keeps its fields", () => {
    expect(validateGame(good)).toEqual(good);
  });

  it("drops fields it does not know", () => {
    const game = validateGame({ ...good, userId: "someone-else", extra: 1 });
    expect(game).toEqual(good);
  });

  it("rejects things that are not games", () => {
    expect(validateGame(null)).toBeNull();
    expect(validateGame("game")).toBeNull();
    expect(validateGame({})).toBeNull();
  });

  it("rejects bad ids, sources and results", () => {
    expect(validateGame({ ...good, id: "has space" })).toBeNull();
    expect(validateGame({ ...good, id: "a".repeat(121) })).toBeNull();
    expect(validateGame({ ...good, source: "other" })).toBeNull();
    expect(validateGame({ ...good, result: "2-0" })).toBeNull();
  });

  it("rejects a PGN that is not legal chess", () => {
    expect(validateGame({ ...good, pgn: "1. e4 e5 2. Ke3" })).toBeNull();
    expect(validateGame({ ...good, pgn: "x".repeat(100_001) })).toBeNull();
  });

  it("removes links that are not https", () => {
    expect(validateGame({ ...good, url: "javascript:alert(1)" })?.url).toBeUndefined();
    expect(validateGame({ ...good, url: "http://lichess.org/x" })?.url).toBeUndefined();
  });

  it("removes optional fields with wrong values instead of failing", () => {
    const game = validateGame({
      ...good,
      playedAt: "not a date",
      userColor: "green",
      white: { name: "alice", rating: "high" },
    });
    expect(game?.playedAt).toBeUndefined();
    expect(game?.userColor).toBeUndefined();
    expect(game?.white).toEqual({ name: "alice" });
  });
});

describe("isGameKey", () => {
  it("allows only letters, digits, - and _", () => {
    expect(isGameKey("pgn-1fq3jx")).toBe(true);
    expect(isGameKey("a/b")).toBe(false);
    expect(isGameKey("")).toBe(false);
    expect(isGameKey(42)).toBe(false);
  });
});

describe("rowToGame", () => {
  const row: GameRow = {
    game_key: "lichess-AbCd1234",
    source: "lichess",
    external_id: "AbCd1234",
    url: "https://lichess.org/AbCd1234",
    white_name: "alice",
    white_rating: 1500,
    black_name: "bob",
    black_rating: null,
    result: "1-0",
    played_at: new Date("2026-12-01T10:00:00.000Z"),
    time_control: "300+0",
    speed: "blitz",
    user_color: "white",
    pgn: good.pgn,
  };

  it("turns a database row back into the same game", () => {
    expect(rowToGame(row)).toEqual(good);
  });

  it("leaves out empty columns", () => {
    const game = rowToGame({ ...row, url: null, played_at: null, user_color: null, speed: null });
    expect(game).not.toHaveProperty("url");
    expect(game).not.toHaveProperty("playedAt");
    expect(game).not.toHaveProperty("userColor");
    expect(game).not.toHaveProperty("speed");
  });
});
