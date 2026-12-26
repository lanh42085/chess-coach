"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ReviewBoard } from "@/components/analysis/ReviewBoard";
import { gameEnd, helpUsed, parsePgn } from "@/lib/chess/pgn";
import type { PlayerInfo } from "@/lib/importers/types";
import { saveGame, useStoredGame } from "@/lib/storage/games";
import { fetchMyGame } from "@/lib/storage/remote";
import { strings } from "@/lib/strings";

const s = strings.gameView;

function Message({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <p className="text-muted">{text}</p>
      <Link href="/import" className="text-accent underline underline-offset-4">
        {s.backToImport}
      </Link>
    </div>
  );
}

function playerLabel(player: PlayerInfo): string {
  return player.rating ? `${player.name} (${player.rating})` : player.name;
}

/** Shows one stored game. `params` comes from the URL: /games/[id]. */
export function GameViewer({ params }: { params: Promise<{ id: string }> }) {
  // `use` unwraps the promise Next.js passes for URL parameters.
  const { id } = use(params);
  const gameId = decodeURIComponent(id);
  const game = useStoredGame(gameId);
  const parsed = useMemo(() => (game ? parsePgn(game.pgn) : null), [game]);
  // The id we already looked up in the account without finding it.
  const [missingId, setMissingId] = useState<string | null>(null);

  // Not in this browser: maybe it was saved from another device. Ask the
  // server; if it has the game, store it here and the page shows it.
  useEffect(() => {
    if (game !== null) return;
    let cancelled = false;
    void fetchMyGame(gameId).then((remote) => {
      if (cancelled) return;
      if (remote) saveGame(remote);
      else setMissingId(gameId);
    });
    return () => {
      cancelled = true; // the visitor moved on before the answer came
    };
  }, [game, gameId]);

  if (game === undefined) return null; // first paint, storage not read yet
  if (game === null) {
    return missingId === gameId ? <Message text={s.notFound} /> : null;
  }
  if (!parsed?.ok) return <Message text={s.unreadable} />;
  const help = helpUsed(parsed.headers);

  return (
    <div className="flex w-full flex-col items-center gap-6">
      <header className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          {playerLabel(game.white)}
          <span className="text-muted"> {strings.importGames.versus} </span>
          {playerLabel(game.black)}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {[
            game.result,
            game.speed,
            game.playedAt &&
              new Date(game.playedAt).toLocaleDateString("en", {
                year: "numeric",
                month: "short",
                day: "numeric",
              }),
            help?.hints ? s.hints.replace("{count}", String(help.hints)) : "",
            help?.takeBacks ? s.takeBacks.replace("{count}", String(help.takeBacks)) : "",
          ]
            .filter(Boolean)
            .join(" · ")}
          {game.url && (
            <>
              {" · "}
              <a
                href={game.url}
                target="_blank"
                rel="noreferrer"
                className="text-accent underline underline-offset-4"
              >
                {s.original[game.source]}
              </a>
            </>
          )}
        </p>
      </header>

      {/* key: a different game gets a fresh board instead of reusing state */}
      <ReviewBoard
        key={game.id}
        gameId={game.id}
        moves={parsed.moves}
        startFen={parsed.startFen}
        end={gameEnd(parsed)}
        initialOrientation={game.userColor ?? "white"}
      />

      <Link href="/import" className="text-accent underline underline-offset-4">
        {s.backToImport}
      </Link>
    </div>
  );
}
