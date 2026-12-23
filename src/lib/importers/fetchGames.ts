// Server-side only: talks to chess.com and Lichess.
// It runs on the server because Lichess requires a User-Agent that names
// the app, and a browser does not let a page set that header.
import {
  chesscomArchivesUrl,
  parseChesscomArchives,
  parseChesscomGames,
} from "./chesscom";
import { lichessGamesUrl, parseLichessGames } from "./lichess";
import type { GameSource, ImportError, ImportedGame } from "./types";

const USER_AGENT = "chess-coach (+https://github.com/lanh42085/chess-coach)";
const TIMEOUT_MS = 10_000;

export type FetchGamesResult =
  | { ok: true; games: ImportedGame[] }
  | { ok: false; error: ImportError };

async function get(url: string, accept: string): Promise<Response> {
  return fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: accept },
    signal: AbortSignal.timeout(TIMEOUT_MS), // give up instead of hanging
  });
}

function errorFor(status: number): ImportError {
  if (status === 404 || status === 410) return "not-found";
  if (status === 429) return "rate-limited";
  return "unavailable";
}

async function fetchLichess(username: string, limit: number): Promise<FetchGamesResult> {
  const response = await get(lichessGamesUrl(username, limit), "application/x-ndjson");
  if (!response.ok) return { ok: false, error: errorFor(response.status) };
  return { ok: true, games: parseLichessGames(await response.text(), username) };
}

async function fetchChesscom(username: string, limit: number): Promise<FetchGamesResult> {
  const archivesResponse = await get(chesscomArchivesUrl(username), "application/json");
  if (!archivesResponse.ok) {
    return { ok: false, error: errorFor(archivesResponse.status) };
  }
  const months = parseChesscomArchives(await archivesResponse.json());

  // Newest month first. If it holds fewer games than we want, also read the
  // month before. One request at a time, as chess.com asks.
  const games: ImportedGame[] = [];
  for (const monthUrl of months.reverse().slice(0, 2)) {
    const response = await get(monthUrl, "application/json");
    if (!response.ok) {
      if (games.length > 0) break; // keep what we already have
      return { ok: false, error: errorFor(response.status) };
    }
    games.push(...parseChesscomGames(await response.json(), username));
    if (games.length >= limit) break;
  }
  return { ok: true, games: games.slice(0, limit) };
}

export async function fetchRecentGames(
  source: Exclude<GameSource, "pgn">,
  username: string,
  limit: number,
): Promise<FetchGamesResult> {
  try {
    return source === "lichess"
      ? await fetchLichess(username, limit)
      : await fetchChesscom(username, limit);
  } catch {
    // Network failure or timeout.
    return { ok: false, error: "unavailable" };
  }
}
