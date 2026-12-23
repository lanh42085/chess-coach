"use client";

import { use, useMemo } from "react";
import Link from "next/link";
import { GameBoard } from "@/components/board/GameBoard";
import { parsePgn } from "@/lib/chess/pgn";
import type { PlayerInfo } from "@/lib/importers/types";
import { useStoredGame } from "@/lib/storage/games";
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
  const game = useStoredGame(decodeURIComponent(id));
  const parsed = useMemo(() => (game ? parsePgn(game.pgn) : null), [game]);

  if (game === undefined) return null; // first paint, storage not read yet
  if (game === null) return <Message text={s.notFound} />;
  if (!parsed?.ok) return <Message text={s.unreadable} />;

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
      <GameBoard
        key={game.id}
        initialMoves={parsed.moves}
        startFen={parsed.startFen}
        initialOrientation={game.userColor ?? "white"}
        readOnly
      />

      <Link href="/import" className="text-accent underline underline-offset-4">
        {s.backToImport}
      </Link>
    </div>
  );
}
