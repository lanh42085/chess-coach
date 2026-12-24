"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { gameFromPgn } from "@/lib/chess/pgn";
import {
  USERNAME_PATTERN,
  type ImportResponse,
  type ImportedGame,
} from "@/lib/importers/types";
import { saveGame } from "@/lib/storage/games";
import { pushGames } from "@/lib/storage/remote";
import { strings } from "@/lib/strings";
import { GameList } from "./GameList";
import { SavedGames } from "./SavedGames";

type Source = "chesscom" | "lichess";

// What the account lookup is doing right now.
type Lookup =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "done"; games: ImportedGame[] }
  | { state: "error"; message: string };

const s = strings.importGames;

const inputClass =
  "rounded-md border border-line bg-surface px-3 py-2 outline-none focus:border-accent";
const primaryButton =
  "rounded-md bg-accent px-4 py-2 font-medium text-background transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";

export function ImportForm() {
  const router = useRouter();
  const [source, setSource] = useState<Source>("chesscom");
  const [username, setUsername] = useState("");
  const [lookup, setLookup] = useState<Lookup>({ state: "idle" });
  const [pgn, setPgn] = useState("");
  const [pgnError, setPgnError] = useState<string | null>(null);

  const { data: session } = authClient.useSession();
  const signedIn = Boolean(session?.user);

  // Remember the game in this browser, then show it. For a signed-in user
  // it is also saved to their account.
  const open = (game: ImportedGame) => {
    saveGame(game);
    if (signedIn) void pushGames([game]);
    router.push(`/games/${game.id}`);
  };

  const fetchGames = async (event: FormEvent) => {
    event.preventDefault(); // stop the browser from reloading the page
    const name = username.trim();
    if (!USERNAME_PATTERN.test(name)) {
      setLookup({ state: "error", message: s.errors["bad-request"] });
      return;
    }
    setLookup({ state: "loading" });
    try {
      const params = new URLSearchParams({ source, username: name });
      const response = await fetch(`/api/games?${params}`);
      const body = (await response.json()) as ImportResponse;
      if ("error" in body) {
        setLookup({ state: "error", message: s.errors[body.error] });
      } else if (body.games.length === 0) {
        setLookup({ state: "error", message: s.errors.empty });
      } else {
        setLookup({ state: "done", games: body.games });
      }
    } catch {
      setLookup({ state: "error", message: s.errors.unavailable });
    }
  };

  const openPgn = (event: FormEvent) => {
    event.preventDefault();
    const result = gameFromPgn(pgn);
    if (result.ok) open(result.game);
    else setPgnError(s.pgnErrors[result.error]);
  };

  return (
    <div className="flex w-full max-w-2xl flex-col gap-10">
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{s.account.heading}</h2>
        <form onSubmit={fetchGames} className="flex flex-wrap items-end gap-3">
          <fieldset className="flex gap-1 rounded-md border border-line bg-surface p-1">
            <legend className="sr-only">{s.account.site}</legend>
            {(["chesscom", "lichess"] as const).map((option) => (
              <label
                key={option}
                className={`cursor-pointer rounded px-3 py-1.5 text-sm font-medium ${
                  source === option ? "bg-accent text-background" : "text-muted hover:text-foreground"
                }`}
              >
                <input
                  type="radio"
                  name="source"
                  value={option}
                  checked={source === option}
                  onChange={() => setSource(option)}
                  className="sr-only"
                />
                {s.sources[option]}
              </label>
            ))}
          </fieldset>
          <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm">
            <span className="text-muted">{s.account.username}</span>
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              className={inputClass}
            />
          </label>
          <button
            type="submit"
            className={primaryButton}
            disabled={lookup.state === "loading" || username.trim() === ""}
          >
            {lookup.state === "loading" ? s.account.loading : s.account.submit}
          </button>
        </form>

        {lookup.state === "error" && (
          <p role="alert" className="text-sm text-danger">
            {lookup.message}
          </p>
        )}
        {lookup.state === "done" && <GameList games={lookup.games} onOpen={open} />}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{s.paste.heading}</h2>
        <form onSubmit={openPgn} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">{s.paste.label}</span>
            <textarea
              value={pgn}
              onChange={(event) => {
                setPgn(event.target.value);
                setPgnError(null);
              }}
              rows={8}
              spellCheck={false}
              placeholder={s.paste.placeholder}
              className={`${inputClass} font-mono text-sm`}
            />
          </label>
          {pgnError && (
            <p role="alert" className="text-sm text-danger">
              {pgnError}
            </p>
          )}
          <button type="submit" className={`${primaryButton} self-start`} disabled={pgn.trim() === ""}>
            {s.paste.submit}
          </button>
        </form>
      </section>

      <SavedGames onOpen={open} />
    </div>
  );
}
