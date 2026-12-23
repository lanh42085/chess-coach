import { describe, expect, it } from "vitest";
import {
  chesscomArchivesUrl,
  parseChesscomArchives,
  parseChesscomGames,
} from "./chesscom";
import { lichessGamesUrl, parseLichessGames } from "./lichess";
import { USERNAME_PATTERN } from "./types";

// Made-up data in the shape each API returns (checked against real responses).

describe("Lichess importer", () => {
  const line = (game: object) => JSON.stringify(game);
  const base = {
    id: "abc12345",
    variant: "standard",
    speed: "blitz",
    createdAt: Date.UTC(2026, 10, 25, 19, 54, 1),
    status: "resign",
    winner: "black",
    players: {
      white: { user: { name: "Alice" }, rating: 1500 },
      black: { user: { name: "Bob" }, rating: 1620 },
    },
    clock: { initial: 180, increment: 2 },
    pgn: "1. b4 g6 0-1",
  };

  it("builds the request URL", () => {
    const url = new URL(lichessGamesUrl("Some_User", 10));
    expect(url.origin + url.pathname).toBe("https://lichess.org/api/games/user/Some_User");
    expect(url.searchParams.get("max")).toBe("10");
    expect(url.searchParams.get("pgnInJson")).toBe("true");
  });

  it("converts a game", () => {
    const [game] = parseLichessGames(line(base), "bob");
    expect(game).toMatchObject({
      id: "lichess-abc12345",
      source: "lichess",
      url: "https://lichess.org/abc12345",
      white: { name: "Alice", rating: 1500 },
      black: { name: "Bob", rating: 1620 },
      result: "0-1",
      playedAt: "2026-11-25T19:54:01.000Z",
      timeControl: "180+2",
      speed: "blitz",
      userColor: "black", // matched without caring about upper/lower case
      pgn: "1. b4 g6 0-1",
    });
  });

  it("reads one game per line and skips blank or damaged lines", () => {
    const text = [line(base), "", "{not json", line({ ...base, id: "second00" })].join("\n");
    expect(parseLichessGames(text, "alice").map((g) => g.externalId)).toEqual([
      "abc12345",
      "second00",
    ]);
  });

  it("skips variants", () => {
    expect(parseLichessGames(line({ ...base, variant: "chess960" }), "alice")).toEqual([]);
  });

  it("treats a finished game without a winner as a draw", () => {
    const [draw] = parseLichessGames(line({ ...base, winner: undefined, status: "stalemate" }), "x");
    expect(draw.result).toBe("1/2-1/2");
    const [aborted] = parseLichessGames(line({ ...base, winner: undefined, status: "aborted" }), "x");
    expect(aborted.result).toBe("*");
  });

  it("names computer and anonymous opponents", () => {
    const [game] = parseLichessGames(
      line({ ...base, players: { white: { aiLevel: 3 }, black: {} } }),
      "x",
    );
    expect(game.white.name).toBe("Stockfish level 3");
    expect(game.black.name).toBe("Anonymous");
    expect(game.userColor).toBeUndefined();
  });
});

describe("Chess.com importer", () => {
  const game = {
    url: "https://www.chess.com/game/live/123456",
    uuid: "11111111-2222-3333-4444-555555555555",
    pgn: "1. d4 d5 1-0",
    rules: "chess",
    time_class: "rapid",
    time_control: "600",
    end_time: Date.UTC(2026, 11, 22, 19, 58, 13) / 1000,
    white: { username: "Alice", rating: 1200, result: "win" },
    black: { username: "Bob", rating: 1180, result: "checkmated" },
  };

  it("builds the archives URL in lower case", () => {
    expect(chesscomArchivesUrl("Alice")).toBe(
      "https://api.chess.com/pub/player/alice/games/archives",
    );
  });

  it("keeps only chess.com API addresses from the archive list", () => {
    const good = "https://api.chess.com/pub/player/alice/games/2026/12";
    expect(
      parseChesscomArchives({ archives: [good, "https://evil.example/x", 42] }),
    ).toEqual([good]);
    expect(parseChesscomArchives({})).toEqual([]);
    expect(parseChesscomArchives(null)).toEqual([]);
  });

  it("converts a game", () => {
    const [converted] = parseChesscomGames({ games: [game] }, "ALICE");
    expect(converted).toMatchObject({
      id: "chesscom-11111111-2222-3333-4444-555555555555",
      source: "chesscom",
      url: game.url,
      white: { name: "Alice", rating: 1200 },
      black: { name: "Bob", rating: 1180 },
      result: "1-0",
      playedAt: "2026-12-22T19:58:13.000Z",
      timeControl: "600",
      speed: "rapid",
      userColor: "white",
    });
  });

  it("maps result codes", () => {
    const resultOf = (white: string, black: string) =>
      parseChesscomGames(
        { games: [{ ...game, white: { ...game.white, result: white }, black: { ...game.black, result: black } }] },
        "x",
      )[0].result;
    expect(resultOf("resigned", "win")).toBe("0-1");
    expect(resultOf("agreed", "agreed")).toBe("1/2-1/2");
    expect(resultOf("timevsinsufficient", "timevsinsufficient")).toBe("1/2-1/2");
    expect(resultOf("aborted", "aborted")).toBe("*");
  });

  it("returns newest first and skips variants and games without PGN", () => {
    const older = { ...game, uuid: "older", end_time: game.end_time - 3600 };
    const variant = { ...game, uuid: "v", rules: "chess960" };
    const noPgn = { ...game, uuid: "n", pgn: undefined };
    const ids = parseChesscomGames({ games: [older, variant, game, noPgn] }, "x").map(
      (g) => g.externalId,
    );
    expect(ids).toEqual([game.uuid, "older"]);
  });

  it("copes with an unexpected body", () => {
    expect(parseChesscomGames({ message: "error" }, "x")).toEqual([]);
  });
});

describe("USERNAME_PATTERN", () => {
  it("accepts normal usernames", () => {
    for (const name of ["hikaru", "Dr_Nykter-stein", "ab", "a1b2c3"]) {
      expect(USERNAME_PATTERN.test(name)).toBe(true);
    }
  });

  it("rejects anything that could change the request URL", () => {
    for (const name of ["", "a", "has space", "a/b", "a?b=1", "../x", "a".repeat(31)]) {
      expect(USERNAME_PATTERN.test(name)).toBe(false);
    }
  });
});
