// Splitting a game into opening, middlegame and endgame by what is on the
// board, not by move number. The idea (count the pieces, look at the back
// ranks) follows the way Lichess divides games; the exact numbers are ours.
import { Chess } from "chess.js";

export type Phase = "opening" | "middlegame" | "endgame";

/** Knights, bishops, rooks and queens of both sides. */
const ENDGAME_PIECES = 6;
const ENDGAME_PIECES_NO_QUEENS = 8;
const MIDDLEGAME_PIECES = 10;
/** Fewer own pieces than this on a back rank means that side has developed. */
const BACK_RANK_FULL = 4;

function phaseOfPosition(fen: string): Phase {
  const board = new Chess(fen).board();
  let pieces = 0;
  let queens = 0;
  for (const row of board) {
    for (const cell of row) {
      if (cell && cell.type !== "p" && cell.type !== "k") pieces += 1;
      if (cell?.type === "q") queens += 1;
    }
  }
  if (pieces <= ENDGAME_PIECES) return "endgame";
  // With the queens gone the kings can come out sooner.
  if (queens === 0 && pieces <= ENDGAME_PIECES_NO_QUEENS) return "endgame";
  if (pieces <= MIDDLEGAME_PIECES) return "middlegame";

  // board()[0] is Black's back rank, board()[7] is White's.
  const onBackRank = (row: (typeof board)[number], color: "w" | "b") =>
    row.filter((cell) => cell && cell.color === color && cell.type !== "k").length;
  const white = onBackRank(board[7], "w");
  const black = onBackRank(board[0], "b");
  // The opening is over when both sides have developed, or when one side
  // has brought out nearly everything while the other dawdles.
  const developed =
    (white < BACK_RANK_FULL && black < BACK_RANK_FULL) ||
    Math.min(white, black) < BACK_RANK_FULL - 1;
  return developed ? "middlegame" : "opening";
}

const ORDER: Record<Phase, number> = { opening: 0, middlegame: 1, endgame: 2 };

/**
 * The phase of every position of a game. A game never goes backwards:
 * once the middlegame has started it does not become the opening again.
 */
export function phasesOf(fens: readonly string[]): Phase[] {
  let current: Phase = "opening";
  return fens.map((fen) => {
    const here = phaseOfPosition(fen);
    if (ORDER[here] > ORDER[current]) current = here;
    return current;
  });
}
