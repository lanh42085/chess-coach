import type { ImportedGame } from "@/lib/importers/types";
import { strings } from "@/lib/strings";

interface GameListProps {
  games: ImportedGame[];
  onOpen: (game: ImportedGame) => void;
}

/** "Won" / "Lost" / "Draw" from the importing user's side, when we know it. */
function outcome(game: ImportedGame): { label: string; className: string } {
  const s = strings.importGames.outcome;
  if (game.result === "1/2-1/2") return { label: s.draw, className: "bg-line text-foreground" };
  if (game.result === "*" || !game.userColor) {
    return { label: game.result, className: "bg-line text-foreground" };
  }
  const won = (game.result === "1-0") === (game.userColor === "white");
  return won
    ? { label: s.won, className: "bg-accent text-background" }
    : { label: s.lost, className: "bg-danger text-background" };
}

function formatDate(iso?: string): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function playerLabel(name: string, rating?: number): string {
  return rating ? `${name} (${rating})` : name;
}

export function GameList({ games, onOpen }: GameListProps) {
  return (
    <ul className="flex flex-col gap-2">
      {games.map((game) => {
        const badge = outcome(game);
        return (
          <li key={game.id}>
            <button
              type="button"
              onClick={() => onOpen(game)}
              className="flex w-full items-center gap-4 rounded-lg border border-line bg-surface px-4 py-3 text-left transition hover:border-accent"
            >
              <span
                className={`w-14 shrink-0 rounded px-2 py-1 text-center text-xs font-semibold ${badge.className}`}
              >
                {badge.label}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  {playerLabel(game.white.name, game.white.rating)}
                  <span className="text-muted"> {strings.importGames.versus} </span>
                  {playerLabel(game.black.name, game.black.rating)}
                </span>
                <span className="block text-sm text-muted">
                  {[game.speed, formatDate(game.playedAt)].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span aria-hidden className="text-muted">
                →
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
