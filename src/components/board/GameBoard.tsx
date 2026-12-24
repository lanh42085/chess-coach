"use client";

// Holds the state of one game and wires the pieces together:
// Board (what you see), MoveList, BoardControls and PromotionDialog.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { gameFromPgn, pgnFromMoves } from "@/lib/chess/pgn";
import { saveGame } from "@/lib/storage/games";
import { pushGames } from "@/lib/storage/remote";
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
  type GameStatus,
  type PlayedMove,
  type PromotionPiece,
} from "@/lib/chess/game";
import { strings } from "@/lib/strings";
import { Board } from "./Board";
import { BoardControls } from "./BoardControls";
import { MoveList } from "./MoveList";
import { PromotionDialog } from "./PromotionDialog";

const NO_MOVES = new Map<string, string[]>();

function statusText(status: GameStatus, turn: Color): string {
  const s = strings.board.status;
  if (status.kind === "checkmate") return s.checkmate[status.winner];
  if (status.kind === "draw") return s.draw[status.reason];
  return s.toMove[turn];
}

interface GameBoardProps {
  /** Moves of an existing game to show. Leave out for an empty board. */
  initialMoves?: PlayedMove[];
  startFen?: string;
  /** View only: step through the moves, but no new moves can be played. */
  readOnly?: boolean;
  initialOrientation?: Color;
}

export function GameBoard({
  initialMoves,
  startFen = START_FEN,
  readOnly = false,
  initialOrientation = "white",
}: GameBoardProps) {
  // The whole game is two values: the moves played, and how many of them
  // are currently shown (ply). Everything else is calculated from these.
  const [moves, setMoves] = useState<PlayedMove[]>(initialMoves ?? []);
  const [ply, setPly] = useState(0);
  const [orientation, setOrientation] = useState<Color>(initialOrientation);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(null);
  const [syncToken, setSyncToken] = useState(0);

  const fen = fenAt(moves, ply, startFen);
  const turn = turnOf(fen);

  // useMemo: recalculate only when the position changes, not on every render.
  const status = useMemo(
    () => gameStatus([startFen, ...moves.slice(0, ply).map((move) => move.fen)]),
    [moves, ply, startFen],
  );
  const destinations = useMemo(
    () =>
      status.kind === "playing" && !readOnly ? legalDestinations(fen) : NO_MOVES,
    [fen, status.kind, readOnly],
  );
  const inCheck = useMemo(() => isCheck(fen), [fen]);
  const lastMove = useMemo<[string, string] | undefined>(() => {
    const move = ply > 0 ? moves[ply - 1] : undefined;
    return move ? [move.from, move.to] : undefined;
  }, [moves, ply]);

  const resyncBoard = () => setSyncToken((token) => token + 1);

  // When the game is over, it can be stored like an imported game and
  // opened on the review screen.
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const signedIn = Boolean(session?.user);
  const canReview = !readOnly && status.kind !== "playing" && ply === moves.length;

  const reviewGame = () => {
    const result =
      status.kind === "checkmate" ? (status.winner === "white" ? "1-0" : "0-1") : "1/2-1/2";
    const pgn = pgnFromMoves(moves, {
      startFen,
      result,
      playedAt: new Date(),
      event: strings.board.review.eventName,
    });
    const stored = gameFromPgn(pgn);
    if (!stored.ok) return; // cannot happen: every move came from our own board
    saveGame(stored.game);
    if (signedIn) void pushGames([stored.game]);
    router.push(`/games/${stored.game.id}`);
  };

  const commitMove = useCallback(
    (from: string, to: string, promotion?: PromotionPiece) => {
      const move = playMove(fen, from, to, promotion);
      if (!move) {
        resyncBoard();
        return;
      }
      // Moving from an earlier position discards the moves that came after it.
      setMoves([...moves.slice(0, ply), move]);
      setPly(ply + 1);
    },
    [fen, moves, ply],
  );

  const handleBoardMove = useCallback(
    (from: string, to: string) => {
      if (isPromotion(fen, from, to)) {
        setPendingPromotion({ from, to }); // ask which piece first
      } else {
        commitMove(from, to);
      }
    },
    [fen, commitMove],
  );

  const goTo = useCallback(
    (target: number) => setPly(Math.max(0, Math.min(moves.length, target))),
    [moves.length],
  );

  // Arrow keys step through the game; Home and End jump to either end.
  useEffect(() => {
    if (pendingPromotion) return;
    const onKey = (event: KeyboardEvent) => {
      const jumps: Record<string, number> = {
        ArrowLeft: ply - 1,
        ArrowRight: ply + 1,
        Home: 0,
        End: moves.length,
      };
      if (event.key in jumps) {
        event.preventDefault();
        goTo(jumps[event.key]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ply, moves.length, goTo, pendingPromotion]);

  return (
    <div className="flex w-full flex-wrap items-start justify-center gap-6">
      <div className="relative aspect-square w-[min(70vh,36rem,100%)]">
        <Board
          fen={fen}
          orientation={orientation}
          turnColor={turn}
          destinations={destinations}
          inCheck={inCheck}
          lastMove={lastMove}
          onMove={handleBoardMove}
          syncToken={syncToken}
        />
        {pendingPromotion && (
          <PromotionDialog
            color={turn}
            onChoose={(piece) => {
              const { from, to } = pendingPromotion;
              setPendingPromotion(null);
              commitMove(from, to, piece);
            }}
            onCancel={() => {
              setPendingPromotion(null);
              resyncBoard();
            }}
          />
        )}
      </div>

      <aside className="flex h-[min(70vh,36rem)] w-72 flex-col gap-3">
        <p
          aria-live="polite"
          className="rounded-md border border-line bg-surface px-4 py-3 font-medium"
        >
          {statusText(status, turn)}
        </p>
        {canReview && (
          <button
            type="button"
            onClick={reviewGame}
            className="rounded-md bg-accent px-4 py-3 font-semibold text-background transition hover:opacity-90"
          >
            {strings.board.review.button}
          </button>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto rounded-md border border-line bg-surface">
          <MoveList
            moves={moves}
            ply={ply}
            onSelect={goTo}
            firstMoveNumber={Number(startFen.split(" ")[5]) || 1}
            blackStarts={turnOf(startFen) === "black"}
          />
        </div>
        <BoardControls
          ply={ply}
          totalPlies={moves.length}
          onGoTo={goTo}
          onFlip={() => setOrientation((o) => (o === "white" ? "black" : "white"))}
          onNewGame={
            readOnly
              ? undefined
              : () => {
                  setMoves([]);
                  setPly(0);
                }
          }
        />
        <p className="text-xs text-muted">{strings.board.keyboardHint}</p>
      </aside>
    </div>
  );
}
