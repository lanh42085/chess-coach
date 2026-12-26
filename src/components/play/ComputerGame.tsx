"use client";

// One game against the engine: choose a side and a level, play, and when
// the game is over store it like an imported game so it can be reviewed.
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Board } from "@/components/board/Board";
import { MoveList } from "@/components/board/MoveList";
import { PromotionDialog } from "@/components/board/PromotionDialog";
import { authClient } from "@/lib/auth/client";
import {
  START_FEN,
  fenAt,
  gameStatus,
  isCheck,
  isPromotion,
  legalDestinations,
  playMove,
  turnOf,
  type Color,
  type PlayedMove,
  type PromotionPiece,
} from "@/lib/chess/game";
import { gameFromPgn, pgnFromMoves } from "@/lib/chess/pgn";
import type { GameResult } from "@/lib/importers/types";
import { computerMove } from "@/lib/play/computer";
import { DEFAULT_LEVEL, LEVELS, legalMoves, levelOf, type LevelId } from "@/lib/play/levels";
import { saveGame } from "@/lib/storage/games";
import { pushGames } from "@/lib/storage/remote";
import { strings } from "@/lib/strings";

const s = strings.play.vsComputer;
const NO_MOVES = new Map<string, string[]>();
const LEVEL_KEY = "chess-coach:computer-level";
type ColorChoice = Color | "random";

const choiceClass = (chosen: boolean) =>
  `rounded-md border px-3 py-2 transition ${
    chosen ? "border-accent bg-accent/10" : "border-line bg-surface hover:border-accent"
  }`;

export function ComputerGame() {
  // ---- Before the game ---------------------------------------------------
  const [colorChoice, setColorChoice] = useState<ColorChoice>("white");
  const [levelId, setLevelId] = useState<LevelId>(DEFAULT_LEVEL);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the saved choice after the page loads
    setLevelId(levelOf(localStorage.getItem(LEVEL_KEY)).id);
  }, []);
  const level = levelOf(levelId);

  // ---- The game ----------------------------------------------------------
  // null until "Start game"; holds what cannot change during a game.
  const [game, setGame] = useState<{ player: Color; startedAt: Date } | null>(null);
  const [moves, setMoves] = useState<PlayedMove[]>([]);
  // How many moves are shown; less than moves.length while looking back.
  const [ply, setPly] = useState(0);
  const [resigned, setResigned] = useState(false);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(null);
  const [syncToken, setSyncToken] = useState(0);

  const player = game?.player ?? "white";
  const fen = fenAt(moves, ply, START_FEN);
  const latestFen = fenAt(moves, moves.length, START_FEN);
  const turn = turnOf(latestFen);
  const atEnd = ply === moves.length;
  const status = useMemo(() => gameStatus([START_FEN, ...moves.map((move) => move.fen)]), [moves]);
  const over = resigned || status.kind !== "playing";
  const playersTurn = game !== null && !over && turn === player;

  const start = () => {
    const side = colorChoice === "random" ? (Math.random() < 0.5 ? "white" : "black") : colorChoice;
    localStorage.setItem(LEVEL_KEY, levelId);
    setMoves([]);
    setPly(0);
    setResigned(false);
    setGame({ player: side, startedAt: new Date() });
  };

  // The computer answers whenever it is its turn.
  useEffect(() => {
    if (!game || over || turn === game.player) return;
    const controller = new AbortController();
    computerMove(latestFen, level, controller.signal)
      // If the engine's move cannot be played, play any legal move instead.
      .then((uci) => uci ?? legalMoves(latestFen)[0])
      .then((uci) => {
        const move =
          uci && playMove(latestFen, uci.slice(0, 2), uci.slice(2, 4), uci[4] as PromotionPiece | undefined);
        if (!move) return;
        setMoves((all) => [...all, move]);
        // Follow the game unless the player is looking at an earlier position.
        setPly((shown) => (shown === moves.length ? shown + 1 : shown));
      })
      .catch(() => undefined); // aborted: the game was left or restarted
    return () => controller.abort();
  }, [game, over, turn, latestFen, level, moves.length]);

  const commitMove = (from: string, to: string, promotion?: PromotionPiece) => {
    const move = playersTurn && atEnd ? playMove(latestFen, from, to, promotion) : null;
    if (!move) {
      setSyncToken((token) => token + 1);
      return;
    }
    setMoves([...moves, move]);
    setPly(moves.length + 1);
  };

  // ---- When it is over ---------------------------------------------------
  const result: GameResult = resigned
    ? player === "white"
      ? "0-1"
      : "1-0"
    : status.kind === "checkmate"
      ? status.winner === "white"
        ? "1-0"
        : "0-1"
      : "1/2-1/2";
  // The finished game in the same shape as an imported one.
  const stored = useMemo(() => {
    if (!game || !over || moves.length === 0) return null;
    const computer = `${s.computer} (${s.levels[levelId].name})`;
    const pgn = pgnFromMoves(moves, {
      result,
      playedAt: game.startedAt,
      event: s.eventName,
      white: game.player === "white" ? s.you : computer,
      black: game.player === "black" ? s.you : computer,
      termination: resigned ? s.terminations[game.player] : undefined,
    });
    const parsed = gameFromPgn(pgn);
    return parsed.ok ? { ...parsed.game, userColor: game.player } : null;
  }, [game, over, moves, result, resigned, levelId]);

  const router = useRouter();
  const { data: session } = authClient.useSession();
  const signedIn = Boolean(session?.user);
  // Saved as soon as it ends, so it is in "Your games" even without a review.
  useEffect(() => {
    if (!stored) return;
    saveGame(stored);
    if (signedIn) void pushGames([stored]);
  }, [stored, signedIn]);

  // ---- The screen --------------------------------------------------------
  if (!game) {
    return (
      <div className="flex w-full max-w-md flex-col gap-5">
        <p className="text-center text-muted">{s.intro}</p>
        <fieldset>
          <legend className="font-semibold">{s.color}</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(["white", "black", "random"] as const).map((choice) => (
              <button
                key={choice}
                type="button"
                aria-pressed={colorChoice === choice}
                onClick={() => setColorChoice(choice)}
                className={`${choiceClass(colorChoice === choice)} text-center font-medium`}
              >
                {s.colors[choice]}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="font-semibold">{s.level}</legend>
          <div className="mt-2 flex flex-col gap-2">
            {LEVELS.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={levelId === item.id}
                onClick={() => setLevelId(item.id)}
                className={`${choiceClass(levelId === item.id)} text-left`}
              >
                <span className="font-medium">
                  {index + 1}. {s.levels[item.id].name}
                </span>
                <span className="block text-sm text-muted">{s.levels[item.id].note}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <button
          type="button"
          onClick={start}
          className="rounded-md bg-accent px-4 py-3 font-semibold text-background transition hover:opacity-90"
        >
          {s.start}
        </button>
      </div>
    );
  }

  const boardStatus = strings.board.status;
  const outcome = resigned
    ? s.resigned
    : status.kind === "checkmate"
      ? `${boardStatus.checkmate[status.winner]} ${status.winner === player ? s.won : s.lost}`
      : status.kind === "draw"
        ? boardStatus.draw[status.reason]
        : "";
  const lastMove = ply > 0 ? ([moves[ply - 1].from, moves[ply - 1].to] as [string, string]) : undefined;

  return (
    <div className="flex w-full flex-wrap items-start justify-center gap-6">
      <div className="relative aspect-square w-[min(70vh,36rem,100%)]">
        <Board
          fen={fen}
          orientation={player}
          turnColor={turnOf(fen)}
          destinations={playersTurn && atEnd ? legalDestinations(latestFen) : NO_MOVES}
          inCheck={isCheck(fen)}
          lastMove={lastMove}
          onMove={(from, to) => {
            if (isPromotion(latestFen, from, to)) setPendingPromotion({ from, to });
            else commitMove(from, to);
          }}
          syncToken={syncToken}
        />
        {pendingPromotion && (
          <PromotionDialog
            color={player}
            onChoose={(piece) => {
              const { from, to } = pendingPromotion;
              setPendingPromotion(null);
              commitMove(from, to, piece);
            }}
            onCancel={() => {
              setPendingPromotion(null);
              setSyncToken((token) => token + 1);
            }}
          />
        )}
      </div>

      <aside className="flex h-[min(70vh,36rem)] w-72 flex-col gap-3">
        <div aria-live="polite" className="rounded-md border border-line bg-surface px-4 py-3">
          <p className="text-sm text-muted">
            {s.computer}: {s.levels[levelId].name}
          </p>
          <p className="font-medium">{over ? outcome : playersTurn ? s.yourMove : s.thinking}</p>
          {!atEnd && (
            <p className="mt-1 text-sm text-muted">
              {s.viewing}{" "}
              <button
                type="button"
                onClick={() => setPly(moves.length)}
                className="text-accent underline underline-offset-4"
              >
                {s.backToGame}
              </button>
            </p>
          )}
        </div>
        {over && stored && (
          <button
            type="button"
            onClick={() => router.push(`/games/${stored.id}`)}
            className="rounded-md bg-accent px-4 py-3 font-semibold text-background transition hover:opacity-90"
          >
            {s.review}
          </button>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto rounded-md border border-line bg-surface">
          <MoveList moves={moves} ply={ply} onSelect={setPly} firstMoveNumber={1} blackStarts={false} />
        </div>
        {over ? (
          <button
            type="button"
            onClick={() => setGame(null)}
            className="rounded-md border border-line bg-surface px-4 py-2 font-medium transition hover:border-accent"
          >
            {s.newGame}
          </button>
        ) : (
          <button
            type="button"
            // Resigning before any move is just leaving: nothing to save.
            onClick={() => (moves.length === 0 ? setGame(null) : setResigned(true))}
            className="rounded-md border border-line bg-surface px-4 py-2 font-medium transition hover:border-danger hover:text-danger"
          >
            {s.resign}
          </button>
        )}
      </aside>
    </div>
  );
}
