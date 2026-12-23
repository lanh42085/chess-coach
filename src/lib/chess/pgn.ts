// Reading PGN, the standard text format for a recorded chess game:
// a block of [Tag "value"] headers followed by the moves.
import { Chess } from "chess.js";
import { START_FEN, type PlayedMove } from "./game";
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
