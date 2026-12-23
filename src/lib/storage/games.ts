"use client";

// Imported games are kept in the browser (localStorage) for now, so the app
// works without an account. A later milestone syncs them to the database.
import { useMemo, useSyncExternalStore } from "react";
import type { ImportedGame } from "@/lib/importers/types";

const KEY = "chess-coach:games";
const MAX_GAMES = 50; // localStorage is small; keep the most recent ones
const CHANGE_EVENT = "chess-coach:games-changed";

function readRaw(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "[]"; // storage blocked (private mode, strict settings)
  }
}

function parse(raw: string): ImportedGame[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? (value as ImportedGame[]) : [];
  } catch {
    return [];
  }
}

/** Save a game, newest first. Saving the same game again moves it to the top. */
export function saveGame(game: ImportedGame): void {
  const games = [game, ...parse(readRaw()).filter((other) => other.id !== game.id)];
  try {
    window.localStorage.setItem(KEY, JSON.stringify(games.slice(0, MAX_GAMES)));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Storage full or blocked: the game simply is not remembered.
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange); // changed in another tab
  window.addEventListener(CHANGE_EVENT, onChange); // changed in this tab
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/**
 * Look up a stored game.
 * - undefined: not known yet (the page is still being prepared on the server)
 * - null: no game with this id in this browser
 */
export function useStoredGame(id: string): ImportedGame | null | undefined {
  // useSyncExternalStore is React's way to read a value that lives outside
  // React (here: localStorage) and re-render when it changes.
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  return useMemo(() => {
    if (raw === null) return undefined;
    return parse(raw).find((game) => game.id === id) ?? null;
  }, [raw, id]);
}
