import { describe, expect, it } from "vitest";
import { START_FEN, playMove, type PlayedMove } from "@/lib/chess/game";
import { parseOngoing } from "./ongoing";

function play(...steps: [string, string][]): PlayedMove[] {
  const moves: PlayedMove[] = [];
  let fen = START_FEN;
  for (const [from, to] of steps) {
    const move = playMove(fen, from, to)!;
    moves.push(move);
    fen = move.fen;
  }
  return moves;
}

const game = {
  player: "black",
  level: "700",
  startedAt: "2026-12-26T08:00:00.000Z",
  moves: play(["e2", "e4"], ["e7", "e5"], ["g1", "f3"]),
  hints: 2,
  takeBacks: 1,
};

describe("a game in progress read back from storage", () => {
  it("comes back as it was saved", () => {
    expect(parseOngoing(JSON.stringify(game))).toEqual(game);
  });

  it("is rebuilt from the moves, not from the stored positions", () => {
    const tampered = { ...game, moves: game.moves.map((move) => ({ ...move, fen: "nonsense" })) };
    expect(parseOngoing(JSON.stringify(tampered))?.moves).toEqual(game.moves);
  });

  it("keeps a promotion", () => {
    const stored = {
      ...game,
      moves: [...play(["h2", "h4"], ["g7", "g5"], ["h4", "g5"], ["g8", "f6"], ["g5", "g6"], ["f6", "g8"], ["g6", "g7"], ["g8", "f6"]),
        { from: "g7", to: "h8", san: "gxh8=N", fen: "" }],
    };
    expect(parseOngoing(JSON.stringify(stored))?.moves.at(-1)?.san).toBe("gxh8=N");
  });

  it("is refused when anything is off", () => {
    expect(parseOngoing(null)).toBeNull();
    expect(parseOngoing("not json")).toBeNull();
    expect(parseOngoing(JSON.stringify({ ...game, player: "green" }))).toBeNull();
    expect(parseOngoing(JSON.stringify({ ...game, level: "godlike" }))).toBeNull();
    expect(parseOngoing(JSON.stringify({ ...game, startedAt: "yesterday" }))).toBeNull();
    // An illegal move in the list.
    const illegal = { ...game, moves: [...game.moves, { from: "a1", to: "a8", san: "Ra8" }] };
    expect(parseOngoing(JSON.stringify(illegal))).toBeNull();
  });

  it("moves a game saved under an old level name to the matching level", () => {
    expect(parseOngoing(JSON.stringify({ ...game, level: "club" }))?.level).toBe("1500");
  });

  it("treats odd counters as zero", () => {
    expect(parseOngoing(JSON.stringify({ ...game, hints: -3, takeBacks: "many" }))).toMatchObject({
      hints: 0,
      takeBacks: 0,
    });
  });
});
