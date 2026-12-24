// Pure helpers around the "games" table: no database access here, so they
// are easy to test.
import { parsePgn } from "@/lib/chess/pgn";
import type { GameResult, GameSource, ImportedGame, PlayerInfo } from "@/lib/importers/types";

const SOURCES: readonly GameSource[] = ["pgn", "chesscom", "lichess"];
const RESULTS: readonly GameResult[] = ["1-0", "0-1", "1/2-1/2", "*"];
const ID_PATTERN = /^[A-Za-z0-9_-]{1,120}$/;
const MAX_PGN_LENGTH = 100_000;

/** How many games one request may save, and how many we list. */
export const MAX_GAMES_PER_REQUEST = 50;

export function isGameKey(value: unknown): value is string {
  return typeof value === "string" && ID_PATTERN.test(value);
}

function text(value: unknown, max: number): string | undefined {
  return typeof value === "string" && value.length > 0 && value.length <= max ? value : undefined;
}

function player(value: unknown): PlayerInfo | null {
  if (typeof value !== "object" || value === null) return null;
  const { name, rating } = value as Record<string, unknown>;
  const cleanName = text(name, 100);
  if (!cleanName) return null;
  const validRating = Number.isInteger(rating) && (rating as number) > 0 && (rating as number) < 5000;
  return validRating ? { name: cleanName, rating: rating as number } : { name: cleanName };
}

/**
 * Check a game that arrived from a browser. Anything can be sent to a public
 * route, so we rebuild the object field by field and return null if it is not
 * a real game. Unknown fields are dropped.
 */
export function validateGame(value: unknown): ImportedGame | null {
  if (typeof value !== "object" || value === null) return null;
  const input = value as Record<string, unknown>;

  const white = player(input.white);
  const black = player(input.black);
  const pgn = text(input.pgn, MAX_PGN_LENGTH);
  const externalId = text(input.externalId, 120);
  if (!isGameKey(input.id) || !white || !black || !pgn || !externalId) return null;
  if (!SOURCES.includes(input.source as GameSource)) return null;
  if (!RESULTS.includes(input.result as GameResult)) return null;
  if (!parsePgn(pgn).ok) return null;

  const game: ImportedGame = {
    id: input.id,
    source: input.source as GameSource,
    externalId,
    white,
    black,
    result: input.result as GameResult,
    pgn,
  };

  // The link is shown as a clickable <a>, so only plain https links pass.
  const url = text(input.url, 300);
  if (url?.startsWith("https://")) game.url = url;
  const playedAt = text(input.playedAt, 40);
  if (playedAt && !Number.isNaN(Date.parse(playedAt))) {
    game.playedAt = new Date(playedAt).toISOString();
  }
  const timeControl = text(input.timeControl, 40);
  if (timeControl) game.timeControl = timeControl;
  const speed = text(input.speed, 30);
  if (speed) game.speed = speed;
  if (input.userColor === "white" || input.userColor === "black") game.userColor = input.userColor;
  return game;
}

/** One row of the "games" table, as the database driver returns it. */
export interface GameRow {
  game_key: string;
  source: string;
  external_id: string;
  url: string | null;
  white_name: string;
  white_rating: number | null;
  black_name: string;
  black_rating: number | null;
  result: string;
  played_at: Date | string | null;
  time_control: string | null;
  speed: string | null;
  user_color: string | null;
  pgn: string;
}

/** Database row -> the shape the rest of the app uses. */
export function rowToGame(row: GameRow): ImportedGame {
  const game: ImportedGame = {
    id: row.game_key,
    source: row.source as GameSource,
    externalId: row.external_id,
    white: { name: row.white_name },
    black: { name: row.black_name },
    result: row.result as GameResult,
    pgn: row.pgn,
  };
  if (row.white_rating !== null) game.white.rating = row.white_rating;
  if (row.black_rating !== null) game.black.rating = row.black_rating;
  if (row.url) game.url = row.url;
  if (row.played_at) game.playedAt = new Date(row.played_at).toISOString();
  if (row.time_control) game.timeControl = row.time_control;
  if (row.speed) game.speed = row.speed;
  if (row.user_color === "white" || row.user_color === "black") game.userColor = row.user_color;
  return game;
}
