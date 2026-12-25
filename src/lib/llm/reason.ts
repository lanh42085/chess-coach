// Asking the language model WHY a weak move is worse, for moves none of our
// rules explains. The browser sends only raw material (the position, the
// engine's moves and scores); the server rebuilds everything the model reads
// from it with the rules of chess, so a browser cannot slip its own text or
// an impossible position into the prompt.
import { Chess, type PieceSymbol } from "chess.js";
import type { Score } from "@/lib/analysis/types";
import { winningChances } from "@/lib/analysis/winChance";
import { strings } from "@/lib/strings";
import type { ReasonInput } from "./reasonPrompt";

export const REASON_MODEL = "claude-opus-5-6";

const s = strings.explain;
const j = s.reason.judge;

/** What the browser sends for one move. Moves are in engine notation ("g4f3"). */
export interface ReasonRequest {
  /** The position before the move. */
  fen: string;
  /** The move played. */
  move: string;
  /** The engine's best line from the position after the move. */
  reply: string[];
  /** The engine's best line from the position before the move. */
  best: string[];
  /** The engine's score with best play, before and after the move. */
  before: Score;
  after: Score;
  /** "Inaccuracy", "Mistake" or "Blunder". */
  verdict: string;
  phase: string;
  /** What our own rules said about the move. */
  noticed: string[];
}

/** How many moves of each line the model is shown. */
const LINE_PLIES = 10;
const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

const isMove = (value: unknown): value is string => typeof value === "string" && UCI.test(value);
const isLine = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length <= 40 && value.every(isMove);

function isScore(value: unknown): value is Score {
  if (typeof value !== "object" || value === null) return false;
  const score = value as Record<string, unknown>;
  if (score.kind === "cp" || score.kind === "mate") return Number.isFinite(score.value);
  return score.kind === "over" && (score.winner === "white" || score.winner === "black" || score.winner === null);
}

/** The request as sent by a browser, checked field by field. */
export function parseReason(value: unknown): ReasonRequest | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  const weak: string[] = [strings.analysis.classes.inaccuracy, strings.analysis.classes.mistake, strings.analysis.classes.blunder];
  if (typeof raw.fen !== "string" || raw.fen.length > 100) return null;
  if (!isMove(raw.move) || !isLine(raw.reply) || !isLine(raw.best) || raw.best.length === 0) return null;
  if (!isScore(raw.before) || !isScore(raw.after)) return null;
  if (!weak.includes(raw.verdict as string)) return null;
  if (!Object.values(s.phases).includes(raw.phase as never)) return null;
  const noticed = raw.noticed;
  if (!Array.isArray(noticed) || noticed.length > 8) return null;
  if (!noticed.every((item) => typeof item === "string" && item.length > 0 && item.length <= 400)) return null;
  return {
    fen: raw.fen,
    move: raw.move,
    reply: raw.reply,
    best: raw.best,
    before: raw.before,
    after: raw.after,
    verdict: raw.verdict as string,
    phase: raw.phase as string,
    noticed: noticed as string[],
  };
}

/** The engine's judgement of a position in words: "clearly better for White". */
export function judgement(score: Score): string {
  const fill = (text: string, white: boolean) =>
    text.replace("{side}", white ? s.sides.white : s.sides.black);
  if (score.kind === "over") return score.winner === null ? j.drawn : fill(j.won, score.winner === "white");
  if (score.kind === "mate") return fill(j.mate, score.value > 0);
  const chances = winningChances(score);
  const size = Math.abs(chances);
  if (size < 0.1) return j.equal;
  return fill(size < 0.3 ? j.slight : size < 0.6 ? j.clear : j.winning, chances > 0);
}

const ORDER: PieceSymbol[] = ["k", "q", "r", "b", "n", "p"];

/** Where every piece stands, one line per side. */
export function pieceList(chess: Chess): string[] {
  return (["w", "b"] as const).map((color) => {
    const own = chess.board().flat().filter((square) => square?.color === color);
    const groups = ORDER.map((type) => {
      const squares = own.filter((square) => square?.type === type).map((square) => square!.square).sort();
      if (squares.length === 0) return "";
      return `${squares.length > 1 ? s.plurals[type] : s.pieces[type]} ${squares.join(", ")}`;
    });
    return `${color === "w" ? s.sides.white : s.sides.black}: ${groups.filter(Boolean).join("; ")}`;
  });
}

/**
 * Plays engine moves on `chess` and writes them as "3... Bg4 4. Be3 Nd7".
 * Null when the first move is not legal; a later illegal move just ends the line.
 */
function playLine(chess: Chess, moves: readonly string[]): { text: string; first: string } | null {
  const parts: string[] = [];
  let first = "";
  for (const [index, move] of moves.slice(0, LINE_PLIES).entries()) {
    const white = chess.turn() === "w";
    const number = chess.moveNumber();
    let san: string;
    try {
      san = chess.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] }).san;
    } catch {
      if (index === 0) return null;
      break;
    }
    if (index === 0) first = san;
    parts.push(white ? `${number}. ${san}` : index === 0 ? `${number}... ${san}` : san);
  }
  return parts.length ? { text: parts.join(" "), first } : null;
}

/** Everything the model reads, built from the position and the engine's moves. */
export function buildReason(request: ReasonRequest): ReasonInput | null {
  let board: Chess;
  try {
    board = new Chess(request.fen);
  } catch {
    return null; // not a legal position
  }
  const white = board.turn() === "w";
  const played = playLine(new Chess(request.fen), [request.move, ...request.reply]);
  const best = playLine(new Chess(request.fen), request.best);
  if (!played || !best || played.first === best.first) return null;
  return {
    move: `${board.moveNumber()}${white ? "." : "..."} ${played.first}`,
    side: white ? "White" : "Black",
    verdict: request.verdict,
    phase: request.phase,
    fen: request.fen,
    pieces: pieceList(board),
    noticed: request.noticed,
    best: best.first,
    judgement: s.reason.judgement
      .replace("{before}", judgement(request.before))
      .replace("{after}", judgement(request.after)),
    playedLine: played.text,
    bestLine: best.text,
  };
}
