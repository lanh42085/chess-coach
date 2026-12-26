// Reading PGN, the standard text format for a recorded chess game:
// a block of [Tag "value"] headers followed by the moves.
import { Chess } from "chess.js";
import { START_FEN, gameStatus, type DrawReason, type PlayedMove } from "./game";
import type { GameResult, ImportedGame } from "@/lib/importers/types";

export type PgnError = "empty" | "invalid" | "variant" | "no-moves";

export type ParsedPgn =
  | {
      ok: true;
      headers: Record<string, string>;
      startFen: string;
      moves: PlayedMove[];
      result: GameResult;
    }
  | { ok: false; error: PgnError };

const HEADER_LINE = /^\[\w+\s+"/;

/**
 * A pasted file may hold several games one after another. Keep the first:
 * cut where a new header block starts after some moves have been seen.
 */
export function firstGame(pgn: string): string {
  const lines = pgn.replace(/\r\n?/g, "\n").trim().split("\n");
  let seenMoves = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (HEADER_LINE.test(line)) {
      if (seenMoves) return lines.slice(0, i).join("\n").trim();
    } else if (line !== "") {
      seenMoves = true;
    }
  }
  return lines.join("\n");
}

function toResult(value: string | undefined): GameResult {
  return value === "1-0" || value === "0-1" || value === "1/2-1/2" ? value : "*";
}

export function parsePgn(input: string): ParsedPgn {
  const pgn = firstGame(input);
  if (pgn === "") return { ok: false, error: "empty" };

  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
  } catch {
    return { ok: false, error: "invalid" };
  }

  // Drop tags that are missing or left as "?".
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(chess.getHeaders())) {
    if (value && value !== "?") headers[key] = value;
  }

  // Chess960, Crazyhouse and friends have different rules; not supported.
  const variant = headers.Variant?.toLowerCase();
  if (variant && variant !== "standard" && variant !== "from position") {
    return { ok: false, error: "variant" };
  }

  const history = chess.history({ verbose: true });
  if (history.length === 0) return { ok: false, error: "no-moves" };

  return {
    ok: true,
    headers,
    startFen: history[0].before ?? START_FEN,
    moves: history.map((move) => ({
      san: move.san,
      from: move.from,
      to: move.to,
      fen: move.after,
    })),
    result: toResult(headers.Result),
  };
}

export type EndReason =
  | "checkmate"
  | DrawReason
  | "resignation"
  | "time"
  | "abandoned"
  | "agreement"
  | "unknown";

/**
 * Why a game ended. The board itself tells us about checkmate and the draw
 * rules; resigning or running out of time is not on the board, so for those
 * we read the "Termination" tag the site wrote.
 * Returns null for a game that has no result yet.
 */
export function gameEnd(
  parsed: Extract<ParsedPgn, { ok: true }>,
): { reason: EndReason; result: GameResult } | null {
  const { result, headers, startFen, moves } = parsed;
  if (result === "*") return null;

  const status = gameStatus([startFen, ...moves.map((move) => move.fen)]);
  if (status.kind === "checkmate") return { reason: "checkmate", result };
  if (status.kind === "draw" && result === "1/2-1/2") return { reason: status.reason, result };

  // Lichess writes "Normal", "Time forfeit", "Abandoned"; chess.com writes
  // sentences such as "Alice won by resignation" or "Game drawn by agreement".
  const text = (headers.Termination ?? "").toLowerCase();
  const drawn = result === "1/2-1/2";
  let reason: EndReason = "unknown";
  if (text.includes("time")) reason = "time";
  else if (text.includes("abandon")) reason = "abandoned";
  else if (text.includes("resign")) reason = "resignation";
  else if (text.includes("agreement")) reason = "agreement";
  else if (text.includes("repetition")) reason = "threefold-repetition";
  else if (text.includes("50") || text.includes("fifty")) reason = "fifty-move-rule";
  else if (text === "normal") reason = drawn ? "agreement" : "resignation";
  // A decisive result cannot come from a draw reason, and the other way round.
  if (!drawn && (reason === "agreement" || reason === "threefold-repetition" || reason === "fifty-move-rule")) {
    reason = "unknown";
  }
  if (drawn && (reason === "resignation" || reason === "abandoned")) reason = "unknown";
  return { reason, result };
}

/** How often the player asked for a hint or took a move back. */
export interface HelpUsed {
  hints: number;
  takeBacks: number;
}

/** The help recorded in a game's tags; null when there was none. */
export function helpUsed(headers: Record<string, string>): HelpUsed | null {
  const read = (value: string | undefined) => (value && /^\d{1,4}$/.test(value) ? Number(value) : 0);
  const help = { hints: read(headers.Hints), takeBacks: read(headers.TakeBacks) };
  return help.hints || help.takeBacks ? help : null;
}

/**
 * Write a game played on our own board as PGN text, so it can be stored and
 * reviewed exactly like an imported game.
 */
export function pgnFromMoves(
  moves: readonly PlayedMove[],
  options: {
    startFen?: string;
    result?: GameResult;
    playedAt?: Date;
    event?: string;
    /** The players' names. */
    white?: string;
    black?: string;
    /** How it ended when the board does not show it, e.g. "White resigned". */
    termination?: string;
    /** Help the player used against the computer; written only when not zero. */
    help?: HelpUsed;
  } = {},
): string {
  const { startFen = START_FEN, result = "*", playedAt, event, white, black, termination, help } = options;
  const headers: [string, string][] = [];
  if (event) headers.push(["Event", event]);
  if (white) headers.push(["White", white]);
  if (black) headers.push(["Black", black]);
  if (playedAt) {
    // "2026-12-24T09:30:15.000Z" -> date "2026.12.24" and time "09:30:15"
    const iso = playedAt.toISOString();
    headers.push(["UTCDate", iso.slice(0, 10).replaceAll("-", ".")]);
    headers.push(["UTCTime", iso.slice(11, 19)]);
  }
  headers.push(["Result", result]);
  if (termination) headers.push(["Termination", termination]);
  // Our own tags: PGN allows extra ones, and other programs ignore them.
  if (help?.hints) headers.push(["Hints", String(help.hints)]);
  if (help?.takeBacks) headers.push(["TakeBacks", String(help.takeBacks)]);
  if (startFen !== START_FEN) headers.push(["SetUp", "1"], ["FEN", startFen]);

  // FEN field 2 is the side to move, field 6 the move number.
  const fields = startFen.split(" ");
  let number = Number(fields[5]) || 1;
  let whiteToMove = fields[1] !== "b";
  const parts: string[] = [];
  moves.forEach((move, index) => {
    if (whiteToMove) parts.push(`${number}. ${move.san}`);
    else parts.push(index === 0 ? `${number}... ${move.san}` : move.san);
    if (!whiteToMove) number += 1;
    whiteToMove = !whiteToMove;
  });

  const headerText = headers.map(([tag, value]) => `[${tag} "${value}"]`).join("\n");
  return `${headerText}\n\n${[...parts, result].join(" ")}`;
}

/** Small stable hash so the same pasted PGN always gets the same id. */
function hashText(text: string): string {
  let hash = 5381;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

function toRating(value: string | undefined): number | undefined {
  const rating = Number(value);
  return Number.isFinite(rating) && rating > 0 ? rating : undefined;
}

/** "2026.12.22" + "19:52:22" (UTC) -> ISO string, or undefined if unusable. */
export function pgnDate(date?: string, time?: string): string | undefined {
  const match = date?.match(/^(\d{4})\.(\d{2})\.(\d{2})$/);
  if (!match) return undefined;
  const clock = time && /^\d{2}:\d{2}:\d{2}$/.test(time) ? time : "00:00:00";
  const parsed = new Date(`${match[1]}-${match[2]}-${match[3]}T${clock}Z`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

/** Turn pasted PGN text into a game the app can store and show. */
export function gameFromPgn(
  input: string,
): { ok: true; game: ImportedGame } | { ok: false; error: PgnError } {
  const parsed = parsePgn(input);
  if (!parsed.ok) return parsed;
  const pgn = firstGame(input);
  const { headers } = parsed;
  const externalId = hashText(pgn);
  return {
    ok: true,
    game: {
      id: `pgn-${externalId}`,
      source: "pgn",
      externalId,
      white: { name: headers.White ?? "White", rating: toRating(headers.WhiteElo) },
      black: { name: headers.Black ?? "Black", rating: toRating(headers.BlackElo) },
      result: parsed.result,
      playedAt: pgnDate(headers.UTCDate ?? headers.Date, headers.UTCTime),
      timeControl: headers.TimeControl,
      pgn,
    },
  };
}
