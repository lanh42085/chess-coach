import { describe, expect, it } from "vitest";
import {
  START_FEN,
  fenAt,
  gameStatus,
  isCheck,
  isPromotion,
  legalDestinations,
  playMove,
  turnOf,
  type PlayedMove,
} from "./game";

/** Play a list of "e2e4"-style moves from the start and return what happened. */
function playAll(coords: string[], startFen = START_FEN): PlayedMove[] {
  const moves: PlayedMove[] = [];
  let fen = startFen;
  for (const coord of coords) {
    const promotion = coord[4] as "q" | "r" | "b" | "n" | undefined;
    const move = playMove(fen, coord.slice(0, 2), coord.slice(2, 4), promotion);
    if (!move) throw new Error(`Illegal move in test setup: ${coord}`);
    moves.push(move);
    fen = move.fen;
  }
  return moves;
}

const fensOf = (moves: PlayedMove[], startFen = START_FEN) => [
  startFen,
  ...moves.map((move) => move.fen),
];

describe("legalDestinations", () => {
  it("gives White 20 moves in the starting position", () => {
    const destinations = legalDestinations(START_FEN);
    const total = [...destinations.values()].reduce((n, d) => n + d.length, 0);
    expect(total).toBe(20);
    expect(destinations.get("e2")).toEqual(["e3", "e4"]);
    expect(destinations.get("g1")?.sort()).toEqual(["f3", "h3"]);
    expect(destinations.has("e1")).toBe(false);
  });

  it("lists a promotion square once, not once per piece", () => {
    const fen = "8/P7/8/8/8/8/8/k6K w - - 0 1";
    expect(legalDestinations(fen).get("a7")).toEqual(["a8"]);
  });
});

describe("playMove", () => {
  it("plays a legal move and switches the turn", () => {
    const move = playMove(START_FEN, "e2", "e4");
    expect(move?.san).toBe("e4");
    expect(turnOf(move!.fen)).toBe("black");
  });

  it("rejects an illegal move", () => {
    expect(playMove(START_FEN, "e2", "e5")).toBeNull();
    expect(playMove(START_FEN, "e7", "e5")).toBeNull(); // not Black's turn
  });

  it("rejects a move that leaves the king in check", () => {
    // The e-file knight is pinned to the king by the rook.
    const fen = "4r1k1/8/8/8/8/8/4N3/4K3 w - - 0 1";
    expect(playMove(fen, "e2", "c3")).toBeNull();
  });

  it("castles kingside", () => {
    const moves = playAll(["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5"]);
    const castle = playMove(moves.at(-1)!.fen, "e1", "g1");
    expect(castle?.san).toBe("O-O");
    expect(castle?.fen.startsWith("r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1")).toBe(true);
  });

  it("captures en passant and removes the captured pawn", () => {
    const moves = playAll(["e2e4", "a7a6", "e4e5", "d7d5"]);
    const capture = playMove(moves.at(-1)!.fen, "e5", "d6");
    expect(capture?.san).toBe("exd6");
    // The black pawn that stood on d5 is gone from rank 5.
    expect(capture?.fen.split("/")[3]).toBe("8");
  });

  it("promotes to the chosen piece", () => {
    const fen = "8/P7/8/8/8/8/8/k6K w - - 0 1";
    expect(isPromotion(fen, "a7", "a8")).toBe(true);
    expect(playMove(fen, "a7", "a8", "n")?.san).toBe("a8=N");
    expect(playMove(fen, "a7", "a8", "q")?.san).toBe("a8=Q+");
    // Without a chosen piece the move is not complete.
    expect(playMove(fen, "a7", "a8")).toBeNull();
  });

  it("does not call an ordinary pawn move a promotion", () => {
    expect(isPromotion(START_FEN, "e2", "e4")).toBe(false);
  });
});

describe("fenAt", () => {
  const moves = playAll(["e2e4", "e7e5", "g1f3"]);

  it("returns the start position at ply 0", () => {
    expect(fenAt(moves, 0)).toBe(START_FEN);
  });

  it("returns the position after each ply", () => {
    expect(fenAt(moves, 1)).toBe(moves[0].fen);
    expect(fenAt(moves, 3)).toBe(moves[2].fen);
  });

  it("clamps a ply beyond the end to the last position", () => {
    expect(fenAt(moves, 99)).toBe(moves[2].fen);
  });
});

describe("gameStatus", () => {
  it("is playing at the start", () => {
    expect(gameStatus([START_FEN])).toEqual({ kind: "playing" });
  });

  it("detects checkmate and names the winner (fool's mate)", () => {
    const moves = playAll(["f2f3", "e7e5", "g2g4", "d8h4"]);
    expect(moves.at(-1)!.san).toBe("Qh4#");
    expect(isCheck(moves.at(-1)!.fen)).toBe(true);
    expect(gameStatus(fensOf(moves))).toEqual({
      kind: "checkmate",
      winner: "black",
    });
    expect(legalDestinations(moves.at(-1)!.fen).size).toBe(0);
  });

  it("detects stalemate", () => {
    const fen = "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1";
    expect(gameStatus([fen])).toEqual({ kind: "draw", reason: "stalemate" });
  });

  it("detects insufficient material", () => {
    const fen = "8/8/8/8/8/8/8/k1K4N w - - 0 1";
    expect(gameStatus([fen])).toEqual({
      kind: "draw",
      reason: "insufficient-material",
    });
  });

  it("detects the fifty-move rule", () => {
    const fen = "8/8/8/8/8/8/R7/k1K5 b - - 100 80";
    expect(gameStatus([fen])).toEqual({
      kind: "draw",
      reason: "fifty-move-rule",
    });
  });

  it("detects threefold repetition from the move history", () => {
    const shuffle = ["g1f3", "g8f6", "f3g1", "f6g8"];
    const once = playAll(shuffle);
    expect(gameStatus(fensOf(once))).toEqual({ kind: "playing" });
    const twice = playAll([...shuffle, ...shuffle]);
    expect(gameStatus(fensOf(twice))).toEqual({
      kind: "draw",
      reason: "threefold-repetition",
    });
  });
});
