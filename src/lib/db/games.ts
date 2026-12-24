// Queries for saved games. Every function takes the user's id and uses it in
// the WHERE clause: that is what keeps one user from seeing another's games.
// The id must come from the session (see lib/auth/server), never from the
// request body.
import type { ImportedGame } from "@/lib/importers/types";
import { db } from "./client";
import { MAX_GAMES_PER_REQUEST, rowToGame, type GameRow } from "./gameRows";

const COLUMNS = `game_key, source, external_id, url, white_name, white_rating,
  black_name, black_rating, result, played_at, time_control, speed, user_color, pgn`;

export async function listGames(userId: string): Promise<ImportedGame[]> {
  const sql = db();
  const rows = (await sql.query(
    `select ${COLUMNS} from games where user_id = $1 order by updated_at desc limit $2`,
    [userId, MAX_GAMES_PER_REQUEST],
  )) as GameRow[];
  return rows.map(rowToGame);
}

export async function getGame(userId: string, gameKey: string): Promise<ImportedGame | null> {
  const sql = db();
  const rows = (await sql.query(
    `select ${COLUMNS} from games where user_id = $1 and game_key = $2`,
    [userId, gameKey],
  )) as GameRow[];
  return rows[0] ? rowToGame(rows[0]) : null;
}

/** Insert the games; a game saved before is refreshed and moved to the top. */
export async function saveGames(userId: string, games: ImportedGame[]): Promise<void> {
  if (games.length === 0) return;
  const sql = db();
  // ${value} here is NOT string pasting: the driver sends values separately
  // from the SQL text, so they cannot change the query (no SQL injection).
  await sql.transaction([
    sql`insert into profiles (user_id) values (${userId}) on conflict do nothing`,
    ...games.map(
      (game) => sql`
        insert into games (user_id, game_key, source, external_id, url,
          white_name, white_rating, black_name, black_rating, result,
          played_at, time_control, speed, user_color, pgn)
        values (${userId}, ${game.id}, ${game.source}, ${game.externalId}, ${game.url ?? null},
          ${game.white.name}, ${game.white.rating ?? null},
          ${game.black.name}, ${game.black.rating ?? null}, ${game.result},
          ${game.playedAt ?? null}, ${game.timeControl ?? null}, ${game.speed ?? null},
          ${game.userColor ?? null}, ${game.pgn})
        on conflict (user_id, game_key) do update set updated_at = now()`,
    ),
  ]);
}
