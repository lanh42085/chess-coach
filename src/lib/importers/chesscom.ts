// Chess.com Published-Data API.
// Docs: https://www.chess.com/news/view/published-data-api
// Games are grouped by month: first ask for the list of months ("archives"),
// then for the games of one month.
import type { Color } from "@/lib/chess/game";
import type { GameResult, ImportedGame } from "./types";

const API_ROOT = "https://api.chess.com/pub/player/";

export function chesscomArchivesUrl(username: string): string {
  return `${API_ROOT}${encodeURIComponent(username.toLowerCase())}/games/archives`;
}

/**
 * Month URLs, oldest first. Anything that is not a chess.com API address is
 * dropped: we only ever fetch from the host we meant to talk to.
 */
export function parseChesscomArchives(body: unknown): string[] {
  const archives = (body as { archives?: unknown })?.archives;
  if (!Array.isArray(archives)) return [];
  return archives.filter(
    (url): url is string => typeof url === "string" && url.startsWith(API_ROOT),
  );
}

interface ChesscomPlayer {
  username?: string;
  rating?: number;
  result?: string;
}

interface ChesscomGame {
  url?: string;
  uuid?: string;
  pgn?: string;
  rules?: string;
  time_class?: string;
  time_control?: string;
  end_time?: number;
  white?: ChesscomPlayer;
  black?: ChesscomPlayer;
}

// Chess.com gives each player a result code. These mean "it was a draw".
const DRAW_CODES = new Set([
  "agreed",
  "repetition",
  "stalemate",
  "insufficient",
  "50move",
  "timevsinsufficient",
]);

function toResult(white?: string, black?: string): GameResult {
  if (white === "win") return "1-0";
  if (black === "win") return "0-1";
  if (white && DRAW_CODES.has(white)) return "1/2-1/2";
  return "*"; // aborted or unknown
}

/** Games of one month, newest first, standard chess only. */
export function parseChesscomGames(body: unknown, username: string): ImportedGame[] {
  const list = (body as { games?: unknown })?.games;
  if (!Array.isArray(list)) return [];
  const wanted = username.toLowerCase();
  const games: ImportedGame[] = [];

  for (const game of list as ChesscomGame[]) {
    if (!game?.pgn || game.rules !== "chess") continue;
    const externalId = game.uuid ?? game.url?.split("/").pop();
    if (!externalId) continue;

    const whiteName = game.white?.username ?? "White";
    const blackName = game.black?.username ?? "Black";
    const userColor: Color | undefined =
      whiteName.toLowerCase() === wanted
        ? "white"
        : blackName.toLowerCase() === wanted
          ? "black"
          : undefined;

    games.push({
      id: `chesscom-${externalId}`,
      source: "chesscom",
      externalId,
      url: game.url,
      white: { name: whiteName, rating: game.white?.rating },
      black: { name: blackName, rating: game.black?.rating },
      result: toResult(game.white?.result, game.black?.result),
      playedAt: game.end_time ? new Date(game.end_time * 1000).toISOString() : undefined,
      timeControl: game.time_control,
      speed: game.time_class,
      userColor,
      pgn: game.pgn,
    });
  }

  return games.sort((a, b) => (b.playedAt ?? "").localeCompare(a.playedAt ?? ""));
}
