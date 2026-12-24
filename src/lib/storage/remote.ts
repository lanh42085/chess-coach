"use client";

// Calls to our own /api/my-games route. Each one fails quietly: if the
// visitor is a guest or the network is down, the game is still in the browser.
import type { ImportedGame } from "@/lib/importers/types";

/** Copy games to the signed-in user's account. True when the server saved them. */
export async function pushGames(games: ImportedGame[]): Promise<boolean> {
  if (games.length === 0) return true;
  try {
    const response = await fetch("/api/my-games", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ games }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** The account's saved games, or null when they could not be loaded. */
export async function fetchMyGames(): Promise<ImportedGame[] | null> {
  try {
    const response = await fetch("/api/my-games");
    if (!response.ok) return null;
    return ((await response.json()) as { games: ImportedGame[] }).games;
  } catch {
    return null;
  }
}

export async function fetchMyGame(id: string): Promise<ImportedGame | null> {
  try {
    const response = await fetch(`/api/my-games?id=${encodeURIComponent(id)}`);
    if (!response.ok) return null;
    return ((await response.json()) as { game: ImportedGame }).game;
  } catch {
    return null;
  }
}
