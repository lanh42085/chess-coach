// GET /api/games?source=lichess&username=someone
// Returns that account's most recent games in the app's own format.
import type { NextRequest } from "next/server";
import { fetchRecentGames } from "@/lib/importers/fetchGames";
import {
  GAMES_PER_IMPORT,
  USERNAME_PATTERN,
  type ImportResponse,
} from "@/lib/importers/types";

const STATUS = { "not-found": 404, "rate-limited": 429, unavailable: 502 } as const;

function json(body: ImportResponse, status = 200) {
  return Response.json(body, { status });
}

export async function GET(request: NextRequest) {
  const source = request.nextUrl.searchParams.get("source");
  const username = request.nextUrl.searchParams.get("username")?.trim() ?? "";

  // Never trust input from the browser: check it before using it in a URL.
  if ((source !== "lichess" && source !== "chesscom") || !USERNAME_PATTERN.test(username)) {
    return json({ error: "bad-request" }, 400);
  }

  const result = await fetchRecentGames(source, username, GAMES_PER_IMPORT);
  if (!result.ok) return json({ error: result.error }, STATUS[result.error]);
  return json({ games: result.games });
}
