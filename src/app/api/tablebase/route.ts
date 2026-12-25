// GET /api/tablebase?fen=<position>
// The certain result of an endgame position, from the Lichess tablebase
// server. Going through our own server lets us check the input and cache.
import { Chess } from "chess.js";
import type { NextRequest } from "next/server";
import { inTablebase, parseTablebase } from "@/lib/tablebase";

const SOURCE = "https://tablebase.lichess.ovh/standard";
/** A position's result never changes, so answers can be kept for a long time. */
const KEEP_SECONDS = 60 * 60 * 24 * 14;

export async function GET(request: NextRequest) {
  const fen = request.nextUrl.searchParams.get("fen") ?? "";

  // Never trust input from the browser: it must be a real, small position.
  let valid = fen.length <= 100;
  try {
    if (valid) new Chess(fen);
  } catch {
    valid = false;
  }
  if (!valid || !inTablebase(fen)) return Response.json({ error: "bad-request" }, { status: 400 });

  try {
    const response = await fetch(`${SOURCE}?fen=${encodeURIComponent(fen)}`, {
      next: { revalidate: KEEP_SECONDS },
    });
    const table = response.ok ? parseTablebase(await response.json()) : null;
    if (!table) return Response.json({ error: "unavailable" }, { status: 502 });
    return Response.json(table, {
      headers: { "Cache-Control": `public, max-age=${KEEP_SECONDS}` },
    });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
}
