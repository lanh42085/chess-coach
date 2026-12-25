// Telling an engine line as plain facts: who takes what, who gives check,
// what each side has lost by the end. Used for weak moves that none of our
// rules can explain: the engine's own lines still show what follows, and
// these sentences let the language model say it without seeing the board.
import { Chess, type Move, type PieceSymbol } from "chess.js";
import type { PositionEval, Score } from "@/lib/analysis/types";
import { winningChances } from "@/lib/analysis/winChance";
import { strings } from "@/lib/strings";
import { listPieces } from "./describe";

const s = strings.explain;
const t = s.story;

/** How many moves of a line are told; a running exchange is always finished. */
const MAX_PLIES = 7;
const HARD_LIMIT = 10;

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

const sideName = (color: "w" | "b") => (color === "w" ? s.sides.white : s.sides.black);

/** One move of the line as a sentence. `last` is the move played before it. */
function tellMove(number: string, move: Move, last: Move | null): string {
  const values = {
    number,
    san: move.san,
    side: sideName(move.color),
    piece: s.pieces[move.piece],
    from: move.from,
    square: move.to,
    captured: move.captured ? s.pieces[move.captured] : "",
    promoted: move.promotion ? s.pieces[move.promotion] : "",
  };
  let text: string;
  if (move.flags.includes("k") || move.flags.includes("q")) text = fill(t.castles, values);
  else if (move.captured) {
    // Taking on the square where the other side just took is taking back.
    const back = last?.captured !== undefined && last.to === move.to;
    text = fill(back ? t.takesBack : t.takes, values);
  } else text = fill(t.goes, values);
  if (move.promotion) text += fill(t.promotes, values);
  if (move.san.endsWith("#")) text += t.mate;
  else if (move.san.endsWith("+")) text += t.check;
  return `${text}.`;
}

export interface LineStory {
  /** One sentence per move. */
  steps: string[];
  /** What each side has lost by the end of the line. */
  balance: string;
}

/**
 * The line `uci` played from `fen`, told move by move. Stops after a few
 * moves, but never in the middle of an exchange on one square.
 */
export function tellLine(fen: string, uci: readonly string[]): LineStory | null {
  const chess = new Chess(fen);
  const steps: string[] = [];
  const lost: Record<"w" | "b", PieceSymbol[]> = { w: [], b: [] };
  let last: Move | null = null;
  for (let index = 0; index < uci.length && index < HARD_LIMIT; index += 1) {
    const text = uci[index];
    let move: Move;
    const white = chess.turn() === "w";
    const number = `${chess.moveNumber()}${white ? "." : "..."}`;
    try {
      move = chess.move({ from: text.slice(0, 2), to: text.slice(2, 4), promotion: text[4] });
    } catch {
      break; // the line does not fit the position: tell what we have
    }
    // Past the limit, only go on while the same square is being fought over.
    const recapture = last?.captured !== undefined && move.captured !== undefined && last.to === move.to;
    if (index >= MAX_PLIES && !recapture) break;
    steps.push(tellMove(number, move, last));
    if (move.captured) lost[move.color === "w" ? "b" : "w"].push(move.captured);
    last = move;
  }
  if (steps.length === 0) return null;
  let balance: string;
  if (lost.w.length === 0 && lost.b.length === 0) balance = t.nothingTaken;
  else {
    const side = (color: "w" | "b") =>
      lost[color].length > 0
        ? fill(t.loses, { side: sideName(color), pieces: listPieces(lost[color]) })
        : fill(t.losesNothing, { side: sideName(color) });
    balance = fill(t.balance, { white: side("w"), black: side("b") });
  }
  return { steps, balance };
}

/** The engine's judgement of a position in words, e.g. "clearly better for White". */
export function judgement(score: Score): string {
  if (score.kind === "over") {
    if (score.winner === null) return t.judge.drawn;
    return fill(t.judge.won, { side: score.winner === "white" ? s.sides.white : s.sides.black });
  }
  const side = (positive: boolean) => (positive ? s.sides.white : s.sides.black);
  if (score.kind === "mate") return fill(t.judge.mate, { side: side(score.value > 0) });
  const chances = winningChances(score);
  const size = Math.abs(chances);
  if (size < 0.1) return t.judge.equal;
  const values = { side: side(chances > 0) };
  if (size < 0.3) return fill(t.judge.slight, values);
  if (size < 0.6) return fill(t.judge.clear, values);
  return fill(t.judge.winning, values);
}

/** What the model is told about a weak move that no rule explains. */
export interface MoveStory {
  /** The engine's judgement before and after the move, in one sentence. */
  judgement: string;
  /** What the engine expects after the move that was played. */
  played: string[];
  /** What the engine expects after the move it preferred. */
  better: string[];
}

const told = (story: LineStory | null) => (story ? [...story.steps, story.balance] : []);

/**
 * The two lines the engine already has for a move: the move played followed
 * by the engine's best answer to it, and the line the engine preferred. Both
 * start from the same position, so their counts can be compared.
 * `move` is the move played, in engine notation ("g4f3").
 */
export function moveStory(
  fenBefore: string,
  move: string,
  evalBefore: PositionEval,
  evalAfter: PositionEval,
): MoveStory | null {
  const best = evalBefore.lines[0];
  const reply = evalAfter.lines[0];
  if (!best || !reply) return null;
  const played = told(tellLine(fenBefore, [move, ...reply.pv]));
  const better = told(tellLine(fenBefore, best.pv));
  if (played.length === 0 && better.length === 0) return null;
  return {
    judgement: fill(t.judgement, { before: judgement(best.score), after: judgement(reply.score) }),
    played,
    better,
  };
}
