"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";
import type { ImportedGame } from "@/lib/importers/types";
import { useStoredGames } from "@/lib/storage/games";
import { fetchMyGames } from "@/lib/storage/remote";
import { strings } from "@/lib/strings";
import { GameList } from "./GameList";

const s = strings.savedGames;

/**
 * Games opened before. A guest sees what is in this browser; a signed-in
 * user also sees what their account holds (for example from another device).
 */
export function SavedGames({ onOpen }: { onOpen: (game: ImportedGame) => void }) {
  const { data: session } = authClient.useSession();
  const userId = session?.user?.id;
  const local = useStoredGames();
  const [remote, setRemote] = useState<ImportedGame[]>([]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void fetchMyGames().then((games) => {
      if (!cancelled && games) setRemote(games);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Browser games first, then account games not already listed.
  const games = useMemo(() => {
    if (!userId) return local;
    const seen = new Set(local.map((game) => game.id));
    return [...local, ...remote.filter((game) => !seen.has(game.id))];
  }, [userId, local, remote]);

  if (games.length === 0) return null;

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{s.heading}</h2>
      {!userId && (
        <p className="text-sm text-muted">
          {s.guestHint}{" "}
          <Link href="/auth/sign-in" className="text-accent underline underline-offset-4">
            {s.signInLink}
          </Link>
        </p>
      )}
      <GameList games={games} onOpen={onOpen} />
    </section>
  );
}
