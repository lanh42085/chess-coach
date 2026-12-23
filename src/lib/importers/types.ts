// One shape for every game, wherever it came from. The rest of the app only
// ever sees ImportedGame, so it does not care about chess.com vs Lichess.
import type { Color } from "@/lib/chess/game";

export type GameSource = "pgn" | "chesscom" | "lichess";
export type GameResult = "1-0" | "0-1" | "1/2-1/2" | "*";

export interface PlayerInfo {
  name: string;
  rating?: number;
}

export interface ImportedGame {
  /** Unique in this app: source + the id the source uses. */
  id: string;
  source: GameSource;
  externalId: string;
  /** Link to the game on the original site, when there is one. */
  url?: string;
  white: PlayerInfo;
  black: PlayerInfo;
  result: GameResult;
  /** ISO date-time the game was played. */
  playedAt?: string;
  /** Raw time control from the source, e.g. "180+0" or "600". */
  timeControl?: string;
  /** "bullet", "blitz", "rapid"... when the source says. */
  speed?: string;
  /** The side the importing user played, when known. */
  userColor?: Color;
  pgn: string;
}

export type ImportError = "not-found" | "rate-limited" | "unavailable";

export type ImportResponse =
  | { games: ImportedGame[] }
  | { error: ImportError | "bad-request" };

/** Both sites allow letters, digits, "_" and "-" in usernames. */
export const USERNAME_PATTERN = /^[A-Za-z0-9_-]{2,30}$/;

export const GAMES_PER_IMPORT = 10;
