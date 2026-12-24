"use client";

// The review screen for one finished game: the board, the engine's verdict
// on every move, and the freedom to try a different move at any point.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Board } from "@/components/board/Board";
import { BoardControls } from "@/components/board/BoardControls";
import { MoveList } from "@/components/board/MoveList";
import { PromotionDialog } from "@/components/board/PromotionDialog";
import { GAME_DEPTH, LIVE_DEPTH, analyzeGame, finishedEval } from "@/lib/analysis/analyzeGame";
import { buildReports, countClasses, positionScore } from "@/lib/analysis/classify";
import { formatLine, lineToSan } from "@/lib/analysis/lines";
import type { PositionEval } from "@/lib/analysis/types";
import { formatScore } from "@/lib/analysis/winChance";
import {
  isCheck,
  isPromotion,
  legalDestinations,
  playMove,
  turnOf,
  type Color,
  type PlayedMove,
  type PromotionPiece,
} from "@/lib/chess/game";
import type { EndReason } from "@/lib/chess/pgn";
import { getEngine } from "@/lib/engine/stockfish";
import type { GameResult } from "@/lib/importers/types";
import { loadAnalysis, saveAnalysis } from "@/lib/storage/analyses";
import { strings } from "@/lib/strings";
import { AnalysisSummary } from "./AnalysisSummary";
import { EvalBar } from "./EvalBar";
import { EvalGraph } from "./EvalGraph";

const s = strings.analysis;
const CLASS_COLORS = {
  best: "text-accent",
  good: "",
  inaccuracy: "text-inaccuracy",
  mistake: "text-mistake",
  blunder: "text-danger",
} as const;

// The sticker drawn on the piece that just moved. Fixed colours: it sits on
// the board, which looks the same in the light and the dark theme.
const BADGES = {
  best: { text: "\u2605", color: "#4c9a6a" },
  good: { text: "\u2713", color: "#7d9a86" },
  inaccuracy: { text: "?!", color: "#d9a514" },
  mistake: { text: "?", color: "#e07b1a" },
  blunder: { text: "??", color: "#cf3b2b" },
} as const;

interface ReviewBoardProps {
  gameId: string;
  moves: PlayedMove[];
  startFen: string;
  initialOrientation?: Color;
  /** Why the game ended; null when it has no result. */
  end?: { reason: EndReason; result: GameResult } | null;
}

/** "White resigned. Black wins." */
function endText(end: { reason: EndReason; result: GameResult }): string {
  const e = s.gameEnd;
  const draws = strings.board.status.draw;
  const loser = end.result === "1-0" ? "black" : "white";
  if (end.result === "1/2-1/2") {
    if (end.reason === "time") return e.timeDraw;
    if (end.reason === "agreement") return e.agreement;
    if (end.reason in draws) return draws[end.reason as keyof typeof draws];
    return e.result["1/2-1/2"];
  }
  if (end.result === "*") return "";
  const won = e.result[end.result];
  if (end.reason === "checkmate") return `${e.checkmate} ${won}`;
  if (end.reason === "resignation" || end.reason === "time" || end.reason === "abandoned") {
    return `${e[end.reason][loser]} ${won}`;
  }
  return won;
}

export function ReviewBoard({
  gameId,
  moves,
  startFen,
  initialOrientation = "white",
  end = null,
}: ReviewBoardProps) {
  // Position 0 is the start; position i is the board after move i.
  const fens = useMemo(() => [startFen, ...moves.map((move) => move.fen)], [startFen, moves]);

  const [ply, setPly] = useState(0);
  const [orientation, setOrientation] = useState<Color>(initialOrientation);
  // Moves the user is trying out, branching off the game at `ply`.
  const [variation, setVariation] = useState<PlayedMove[]>([]);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(null);
  const [syncToken, setSyncToken] = useState(0);

  // ---- Analysis of the game itself -------------------------------------
  const [evals, setEvals] = useState<(PositionEval | undefined)[]>([]);

  useEffect(() => {
    const cached = loadAnalysis(gameId, GAME_DEPTH, fens.length);
    const working: (PositionEval | undefined)[] = cached ?? new Array(fens.length).fill(undefined);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading saved work for this game
    setEvals(working);
    if (cached) return;

    // AbortController lets us stop the engine if the page is left midway.
    const controller = new AbortController();
    analyzeGame(
      fens,
      working,
      (index, evaluation) => {
        working[index] = evaluation;
        setEvals([...working]);
      },
      controller.signal,
    )
      .then(() => {
        if (!controller.signal.aborted) saveAnalysis(gameId, GAME_DEPTH, working as PositionEval[]);
      })
      .catch(() => undefined); // aborted: nothing to do
    return () => controller.abort();
  }, [gameId, fens]);

  const reports = useMemo(() => buildReports(fens, moves, evals), [fens, moves, evals]);
  const analyzed = evals.filter(Boolean).length;
  const finished = analyzed === fens.length;
  const counts = useMemo(() => countClasses(fens, reports), [fens, reports]);

  // ---- The position on screen ------------------------------------------
  const inVariation = variation.length > 0;
  const fen = inVariation ? variation[variation.length - 1].fen : fens[ply];
  const turn = turnOf(fen);

  // A tried line is not part of the stored analysis: ask the engine live.
  const [live, setLive] = useState<{ fen: string; evaluation: PositionEval } | null>(null);
  useEffect(() => {
    if (!inVariation) return;
    const over = finishedEval(fen);
    if (over) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- no engine needed for a finished game
      setLive({ fen, evaluation: over });
      return;
    }
    const controller = new AbortController();
    getEngine()
      .analyze(fen, {
        depth: LIVE_DEPTH,
        lines: 3,
        signal: controller.signal,
        onUpdate: (evaluation) => setLive({ fen, evaluation }),
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [fen, inVariation]);

  const current: PositionEval | undefined = inVariation
    ? live?.fen === fen
      ? live.evaluation
      : undefined
    : evals[ply];
  const score = current ? positionScore(current) : null;
  const gameOver = Boolean(current?.over) || finishedEval(fen) !== null;

  const destinations = useMemo(
    () => (gameOver ? new Map<string, string[]>() : legalDestinations(fen)),
    [fen, gameOver],
  );
  const inCheck = useMemo(() => isCheck(fen), [fen]);
  const lastMove = useMemo<[string, string] | undefined>(() => {
    const move = inVariation ? variation[variation.length - 1] : moves[ply - 1];
    return move ? [move.from, move.to] : undefined;
  }, [inVariation, variation, moves, ply]);
  const arrows = useMemo(() => {
    const best = current?.lines[0]?.pv[0];
    return best ? [{ from: best.slice(0, 2), to: best.slice(2, 4) }] : [];
  }, [current]);

  // ---- Moving around ----------------------------------------------------
  const goTo = useCallback(
    (target: number) => {
      setVariation([]);
      setPly(Math.max(0, Math.min(moves.length, target)));
    },
    [moves.length],
  );

  const tryMove = useCallback(
    (from: string, to: string, promotion?: PromotionPiece) => {
      const move = playMove(fen, from, to, promotion);
      if (!move) {
        setSyncToken((token) => token + 1);
        return;
      }
      // Playing the game's own next move just steps forward.
      const next = moves[ply];
      if (!inVariation && next && next.san === move.san) setPly(ply + 1);
      else setVariation([...variation, move]);
    },
    [fen, moves, ply, inVariation, variation],
  );

  const handleBoardMove = useCallback(
    (from: string, to: string) => {
      if (isPromotion(fen, from, to)) setPendingPromotion({ from, to });
      else tryMove(from, to);
    },
    [fen, tryMove],
  );

  useEffect(() => {
    if (pendingPromotion) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        // Inside a tried line, "back" takes back one tried move first.
        if (inVariation) setVariation(variation.slice(0, -1));
        else goTo(ply - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (!inVariation) goTo(ply + 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        goTo(0);
      } else if (event.key === "End") {
        event.preventDefault();
        goTo(moves.length);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ply, moves.length, goTo, inVariation, variation, pendingPromotion]);

  // ---- What to say about the move just played ---------------------------
  const report = !inVariation && ply > 0 ? reports[ply - 1] : null;
  const bestSan =
    report?.best && report.class !== "best" ? lineToSan(fens[ply - 1], [report.best], 1)[0] : null;

  const badge = useMemo(
    () => (report ? { square: moves[ply - 1].to, ...BADGES[report.class] } : null),
    [report, moves, ply],
  );

  return (
    <div className="flex w-full max-w-5xl flex-col gap-4">
      {/* From 640px wide the board shrinks so the side panel stays beside it
          (27rem = panel + eval bar + gaps + page padding). */}
      <div className="flex w-full flex-wrap items-start justify-center gap-4 sm:flex-nowrap">
        <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          <EvalBar score={score} orientation={orientation} />
          <div className="relative aspect-square w-[min(70vh,36rem,calc(100vw-6rem))] sm:w-[min(70vh,36rem,calc(100vw-27rem))]">
            <Board
              fen={fen}
              orientation={orientation}
              turnColor={turn}
              destinations={destinations}
              inCheck={inCheck}
              lastMove={lastMove}
              onMove={handleBoardMove}
              syncToken={syncToken}
              arrows={arrows}
              badge={badge}
            />
            {pendingPromotion && (
              <PromotionDialog
                color={turn}
                onChoose={(piece) => {
                  const { from, to } = pendingPromotion;
                  setPendingPromotion(null);
                  tryMove(from, to, piece);
                }}
                onCancel={() => {
                  setPendingPromotion(null);
                  setSyncToken((token) => token + 1);
                }}
              />
            )}
          </div>
        </div>
          {/* Stepping through the game, right under the board */}
          <BoardControls
            large
            ply={ply}
            totalPlies={moves.length}
            onGoTo={goTo}
            onFlip={() => setOrientation((o) => (o === "white" ? "black" : "white"))}
          />
          <p className="text-xs text-muted">{strings.board.keyboardHint}</p>
        </div>

        <aside className="flex h-[min(70vh,36rem)] w-80 shrink-0 flex-col gap-3">
          {/* Verdict on the last move, or the line being tried */}
          <div aria-live="polite" className="rounded-md border border-line bg-surface px-4 py-3 text-sm">
            {inVariation ? (
              <>
                <p className="font-semibold text-accent">{s.variation.label}</p>
                <p className="mt-1 max-h-24 overflow-y-auto">
                  {formatLine(
                    fens[ply],
                    variation.map((move) => move.san),
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setVariation([])}
                  className="mt-2 text-accent underline underline-offset-4"
                >
                  {s.variation.back}
                </button>
              </>
            ) : report ? (
              <>
                <p className={`font-semibold ${CLASS_COLORS[report.class]}`}>
                  {moves[ply - 1].san}: {s.classes[report.class]}
                </p>
                {bestSan && (
                  <p className="mt-1 text-muted">
                    {s.bestWas} <span className="font-medium text-foreground">{bestSan}</span>
                  </p>
                )}
              </>
            ) : (
              <p className="text-muted">{s.variation.hint}</p>
            )}
            {/* At the last move: say that, and why, the game stopped here */}
            {end && !inVariation && ply === moves.length && (
              <p className="mt-2 border-t border-line pt-2">
                <span className="font-semibold">{s.gameEnd.heading}.</span> {endText(end)}
              </p>
            )}
          </div>

          {/* What the engine sees in this position */}
          <div className="rounded-md border border-line bg-surface px-4 py-3 text-sm">
            <p className="flex justify-between font-semibold">
              {s.engineLines}
              {current && !current.over && (
                <span className="font-normal text-muted">
                  {s.depth} {current.depth}
                </span>
              )}
            </p>
            {current?.over ? (
              <p className="mt-1 text-muted">{formatScore(current.over)}</p>
            ) : current ? (
              <ol className="mt-1 flex flex-col gap-1">
                {current.lines.map((line, index) => (
                  <li key={index} className="flex gap-2">
                    <span className="w-12 shrink-0 font-semibold tabular-nums">
                      {formatScore(line.score)}
                    </span>
                    <span className="text-muted">{formatLine(fen, lineToSan(fen, line.pv))}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-1 text-muted">{s.thinking}</p>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto rounded-md border border-line bg-surface">
            <MoveList
              moves={moves}
              ply={ply}
              onSelect={goTo}
              firstMoveNumber={Number(startFen.split(" ")[5]) || 1}
              blackStarts={turnOf(startFen) === "black"}
              classes={reports.map((item) => item?.class)}
            />
          </div>
        </aside>
      </div>

      <div className="flex flex-col gap-2">
        <p className="flex items-center gap-3 text-sm text-muted">
          {finished ? s.done : `${s.analyzing} ${analyzed}/${fens.length}`}
          {!finished && (
            <progress className="h-1.5 flex-1" value={analyzed} max={fens.length} />
          )}
        </p>
        <EvalGraph evals={evals} reports={reports} ply={ply} onSelect={goTo} />
      </div>

      {finished && (
        <div className="max-w-sm rounded-md border border-line bg-surface px-4 py-3">
          <AnalysisSummary counts={counts} />
        </div>
      )}
    </div>
  );
}
