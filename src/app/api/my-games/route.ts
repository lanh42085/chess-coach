// The signed-in user's saved games.
//   GET  /api/my-games          -> { games: [...] }  most recent first
//   GET  /api/my-games?id=KEY   -> { game: {...} }
//   POST /api/my-games          -> body { games: [...] }, saves them
// Guests get 401: their games stay in the browser.
import type { NextRequest } from "next/server";
import { currentUserId } from "@/lib/auth/server";
import { MAX_GAMES_PER_REQUEST, isGameKey, validateGame } from "@/lib/db/gameRows";
import { getGame, listGames, saveGames } from "@/lib/db/games";

function error(code: string, status: number) {
  return Response.json({ error: code }, { status });
}

export async function GET(request: NextRequest) {
  const userId = await currentUserId();
  if (!userId) return error("unauthorized", 401);

  const id = request.nextUrl.searchParams.get("id");
  if (id === null) return Response.json({ games: await listGames(userId) });
  if (!isGameKey(id)) return error("bad-request", 400);
  const game = await getGame(userId, id);
  return game ? Response.json({ game }) : error("not-found", 404);
}

export async function POST(request: NextRequest) {
  // Only accept requests sent by our own pages, not by another website
  // using the visitor's cookies.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) {
    return error("forbidden", 403);
  }

  const userId = await currentUserId();
  if (!userId) return error("unauthorized", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return error("bad-request", 400);
  }
  const list = (body as { games?: unknown } | null)?.games;
  if (!Array.isArray(list) || list.length > MAX_GAMES_PER_REQUEST) {
    return error("bad-request", 400);
  }
  // Keep the valid games, silently skip anything malformed.
  const games = list.map(validateGame).filter((game) => game !== null);
  await saveGames(userId, games);
  return Response.json({ saved: games.length });
}
