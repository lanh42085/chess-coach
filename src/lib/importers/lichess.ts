// Lichess game export.
// Docs: https://lichess.org/api  (Games > Export games of a user)
import type { Color } from "@/lib/chess/game";
import type { GameResult, ImportedGame, PlayerInfo } from "./types";

// Asking only for these speeds leaves out variants such as Chess960.
const STANDARD_SPEEDS = "ultraBullet,bullet,blitz,rapid,classical,correspondence";

export function lichessGamesUrl(username: string, max: number): string {
  const params = new URLSearchParams({
    max: String(max),
    pgnInJson: "true", // include the full PGN in each JSON object
    clocks: "true",
    perfType: STANDARD_SPEEDS,
  });
  return `https://lichess.org/api/games/user/${encodeURIComponent(username)}?${params}`;
}

// Only the fields we read. Lichess sends more.
interface LichessPlayer {
  user?: { name?: string };
  rating?: number;
  aiLevel?: number;
}

interface LichessGame {
  id?: string;
  variant?: string;
  speed?: string;
  createdAt?: number;
  status?: string;
  winner?: Color;
  players?: { white?: LichessPlayer; black?: LichessPlayer };
  clock?: { initial?: number; increment?: number };
  pgn?: string;
}

// Games that ended without a result.
const UNFINISHED = new Set(["created", "started", "aborted", "noStart", "unknownFinish"]);

function toPlayer(player: LichessPlayer | undefined): PlayerInfo {
  if (player?.aiLevel) return { name: `Stockfish level ${player.aiLevel}` };
  return { name: player?.user?.name ?? "Anonymous", rating: player?.rating };
}

function toResult(game: LichessGame): GameResult {
  if (game.winner === "white") return "1-0";
  if (game.winner === "black") return "0-1";
  return UNFINISHED.has(game.status ?? "") ? "*" : "1/2-1/2";
}

/**
 * Lichess answers with NDJSON: one JSON object per line, one line per game.
 * `username` is the account that was asked for, used to mark which side it played.
 */
export function parseLichessGames(ndjson: string, username: string): ImportedGame[] {
  const wanted = username.toLowerCase();
  const games: ImportedGame[] = [];

  for (const line of ndjson.split("\n")) {
    if (line.trim() === "") continue;
    let game: LichessGame;
    try {
      game = JSON.parse(line);
    } catch {
      continue; // skip a damaged line instead of failing the whole import
    }
    if (!game.id || !game.pgn || game.variant !== "standard") continue;

    const white = toPlayer(game.players?.white);
    const black = toPlayer(game.players?.black);
    const userColor: Color | undefined =
      white.name.toLowerCase() === wanted
        ? "white"
        : black.name.toLowerCase() === wanted
          ? "black"
          : undefined;

    games.push({
      id: `lichess-${game.id}`,
      source: "lichess",
      externalId: game.id,
      url: `https://lichess.org/${game.id}`,
      white,
      black,
      result: toResult(game),
      playedAt: game.createdAt ? new Date(game.createdAt).toISOString() : undefined,
      timeControl:
        game.clock?.initial !== undefined
          ? `${game.clock.initial}+${game.clock.increment ?? 0}`
          : undefined,
      speed: game.speed,
      userColor,
      pgn: game.pgn,
    });
  }
  return games;
}
