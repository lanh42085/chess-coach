"use client";

// The review screen for one finished game: the board, the engine's verdict
// on every move, and the freedom to try a different move at any point.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Board } from "@/components/board/Board";
import { BoardControls } from "@/components/board/BoardControls";
import { MoveList } from "@/components/board/MoveList";
import { PromotionDialog } from "@/components/board/PromotionDialog";
import { GAME_DEPTH, LIVE_DEPTH, analyzeGame, finishedEval } from "@/lib/analysis/analyzeGame";
import { buildReports, classifyMove, countClasses, positionScore } from "@/lib/analysis/classify";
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
import { describeMove } from "@/lib/explain/describe";
import { explainMove, type LessonTag } from "@/lib/explain/explainMove";
import { phasesOf } from "@/lib/explain/phase";
import { summarizeGame } from "@/lib/explain/summary";
import { showLine, showMove, type MoveStyle } from "@/lib/explain/words";
import { fetchTablebase, inTablebase, type Tablebase } from "@/lib/tablebase";
import type { GameResult } from "@/lib/importers/types";
import { loadAnalysis, saveAnalysis } from "@/lib/storage/analyses";
import { authClient } from "@/lib/auth/client";
import { strings } from "@/lib/strings";
import { AnalysisSummary } from "./AnalysisSummary";
import { EvalBar } from "./EvalBar";
import { GameSummary } from "./GameSummary";
import { Explanation } from "./Explanation";
import { EvalGraph } from "./EvalGraph";

const s = strings.analysis;

// The sticker drawn on the piece that just moved. Fixed colours: it sits on
// the board, which looks the same in the light and the dark theme.
// How many moves of the engine's line "Show this line" steps through.
const GUIDE_MOVES = 6;
const STYLE_KEY = "chess-coach:move-style";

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
  // Showing the better move steps back one move first; this remembers which
  // move of the game to return to afterwards.
  const [returnPly, setReturnPly] = useState<number | null>(null);
  // Tried moves after the one on screen, kept so stepping back inside a
  // tried line does not throw the rest of it away.
  const [tail, setTail] = useState<PlayedMove[]>([]);
  // The engine's line being shown move by move; "Next move" follows it for
  // as long as the tried moves are still the start of this line.
  const [guide, setGuide] = useState<PlayedMove[]>([]);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(null);
  const [syncToken, setSyncToken] = useState(0);
  // Notation ("Bxd8") or plain words ("bishop takes queen on d8"); the
  // choice is remembered in this browser.
  const [moveStyle, setMoveStyle] = useState<MoveStyle>("notation");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the saved choice after the page loads
    if (localStorage.getItem(STYLE_KEY) === "words") setMoveStyle("words");
  }, []);
  const chooseStyle = (style: MoveStyle) => {
    setMoveStyle(style);
    localStorage.setItem(STYLE_KEY, style);
  };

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
  // Finished evaluations of tried positions, kept so each tried move can be
  // explained by comparing the position before it with the one after it.
  const [tried, setTried] = useState<Record<string, PositionEval>>({});
  useEffect(() => {
    if (!inVariation) return;
    const known = tried[fen] ?? finishedEval(fen);
    if (known) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- no engine needed: already worked out
      setLive({ fen, evaluation: known });
      if (!tried[fen]) setTried((all) => ({ ...all, [fen]: known }));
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
      .then((evaluation) => setTried((all) => ({ ...all, [fen]: evaluation })))
      .catch(() => undefined);
    return () => controller.abort();
  }, [fen, inVariation, tried]);

  // Stepping quickly can leave the position before the last tried move
  // without an evaluation; the note on that move needs it, so fetch it once
  // the position on screen is done.
  const previousTriedFen = variation.length > 1 ? variation[variation.length - 2].fen : null;
  useEffect(() => {
    if (!previousTriedFen || tried[previousTriedFen] || !tried[fen]) return;
    const controller = new AbortController();
    getEngine()
      .analyze(previousTriedFen, { depth: LIVE_DEPTH, lines: 3, signal: controller.signal })
      .then((evaluation) => setTried((all) => ({ ...all, [previousTriedFen]: evaluation })))
      .catch(() => undefined);
    return () => controller.abort();
  }, [previousTriedFen, fen, tried]);

  const current: PositionEval | undefined = inVariation
    ? live?.fen === fen
      ? live.evaluation
      : undefined
    : evals[ply];
  const score = current ? positionScore(current) : null;
  const gameOver = Boolean(current?.over) || finishedEval(fen) !== null;

  // True while every tried move is still a move of the engine's line.
  const followingGuide =
    inVariation &&
    variation.length <= guide.length &&
    variation.every((move, index) => move.san === guide[index].san);
  const onGuide = followingGuide && variation.length < guide.length;
  const nextGuideMove = useCallback(() => {
    if (onGuide) setVariation(guide.slice(0, variation.length + 1));
  }, [onGuide, guide, variation.length]);

  /** Show the tried line up to move `count`, keeping the moves after it. */
  const showTried = useCallback(
    (count: number) => {
      const all = [...variation, ...tail];
      setVariation(all.slice(0, count));
      setTail(all.slice(count));
    },
    [variation, tail],
  );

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
      setTail([]);
      setReturnPly(null);
      setGuide([]);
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
      else if (tail[0]?.san === move.san) showTried(variation.length + 1);
      else {
        setVariation([...variation, move]);
        setTail([]);
      }
    },
    [fen, moves, ply, inVariation, variation, tail, showTried],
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
        if (inVariation && variation.length === 1 && returnPly !== null) goTo(returnPly);
        else if (inVariation) showTried(variation.length - 1);
        else goTo(ply - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (inVariation && tail.length > 0) showTried(variation.length + 1);
        else if (inVariation) nextGuideMove();
        else goTo(ply + 1);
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
  }, [
    ply,
    moves.length,
    goTo,
    inVariation,
    variation,
    tail,
    showTried,
    returnPly,
    pendingPromotion,
    nextGuideMove,
  ]);

  // ---- What to say about the move just played ---------------------------
  // With few pieces left the result is known for certain: ask the endgame
  // tablebase about the position before the move on screen. The note shows
  // at once and gains its certain verdict when the answer arrives.
  const [tables, setTables] = useState<Record<string, Tablebase | null>>({});
  // Only signed-in players can ask for the AI wording of a mistake.
  const { data: session } = authClient.useSession();
  const signedIn = Boolean(session?.user);
  const notedFen = inVariation
    ? variation.length > 1
      ? variation[variation.length - 2].fen
      : fens[ply]
    : ply > 0
      ? fens[ply - 1]
      : null;
  useEffect(() => {
    if (!notedFen || !inTablebase(notedFen) || notedFen in tables) return;
    let current = true;
    fetchTablebase(notedFen).then((table) => {
      if (current) setTables((all) => ({ ...all, [notedFen]: table }));
    });
    return () => {
      current = false;
    };
  }, [notedFen, tables]);

  const report = !inVariation && ply > 0 ? reports[ply - 1] : null;
  const phases = useMemo(() => phasesOf(fens), [fens]);
  // The coach's note: facts worked out from the board and the engine's lines.
  const explanation = useMemo(() => {
    const before = evals[ply - 1];
    const after = evals[ply];
    if (!report || !before || !after) return null;
    const data = explainMove({
      fenBefore: fens[ply - 1],
      move: moves[ply - 1],
      previous: moves[ply - 2],
      report,
      evalBefore: before,
      evalAfter: after,
      history: moves.slice(0, ply - 1),
      phase: phases[ply - 1],
      tablebase: tables[fens[ply - 1]],
    });
    return data ? describeMove(fens[ply - 1], data, moveStyle) : null;
  }, [report, evals, fens, moves, ply, moveStyle, phases, tables]);

  // ---- The whole game at a glance ----------------------------------------
  // Once every move is judged, find the lesson behind each weak move (the
  // same rules as the note above) and count them up for both sides. Finding
  // a lesson takes a moment, so it is done one move at a time between screen
  // updates instead of freezing the page, and each answer is kept.
  const [tags, setTags] = useState<(LessonTag | null)[] | null>(null);
  const lessonCache = useRef(
    new Map<number, { table: Tablebase | null | undefined; tag: LessonTag | null }>(),
  );
  useEffect(() => {
    if (!finished) return;
    const cache = lessonCache.current;
    // Good moves carry no lesson, so only the weak ones need the work; a move
    // is redone when the endgame tablebase has since answered for it.
    const todo = moves.flatMap((_, index) => {
      const moveClass = reports[index]?.class;
      if (!moveClass || moveClass === "best" || moveClass === "good") return [];
      const known = cache.get(index);
      return known && known.table === tables[fens[index]] ? [] : [index];
    });
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      if (cancelled) return;
      const index = todo.shift();
      if (index === undefined) {
        setTags(moves.map((_, at) => cache.get(at)?.tag ?? null));
        return;
      }
      const moveReport = reports[index];
      const before = evals[index];
      const after = evals[index + 1];
      const table = tables[fens[index]];
      const data =
        moveReport && before && after
          ? explainMove({
              fenBefore: fens[index],
              move: moves[index],
              previous: moves[index - 1],
              report: moveReport,
              evalBefore: before,
              evalAfter: after,
              history: moves.slice(0, index),
              phase: phases[index],
              tablebase: table,
            })
          : null;
      cache.set(index, { table, tag: data?.problem?.tag ?? null });
      timer = setTimeout(step, 0);
    };
    timer = setTimeout(step, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [finished, moves, reports, evals, fens, phases, tables]);
  const summary = useMemo(
    // The part of the game shown beside a move is that of the position after it.
    () => (tags ? summarizeGame(fens, reports, phases.slice(1), tags) : null),
    [tags, fens, reports, phases],
  );
  /** "12. Nf3" or "12... Nf6" for move `at` of the game. */
  const moveLabel = (at: number) => {
    const [, mover, , , , number] = fens[at - 1].split(" ");
    return `${number}${mover === "w" ? "." : "..."} ${showMove(fens[at - 1], moves[at - 1].san, moveStyle, true)}`;
  };

  // For a weak move with no lesson: the position and the engine's own lines
  // and scores, so the AI can be asked why the move is worse.
  const engine = useMemo(() => {
    const before = evals[ply - 1]?.lines[0];
    const after = evals[ply]?.lines[0];
    if (ply === 0 || !before || !after || explanation?.principle) return null;
    const move = moves[ply - 1];
    // "e8=Q" -> the engine writes that move as "e7e8q".
    const promotion = move.san.match(/=([QRBN])/)?.[1].toLowerCase() ?? "";
    return {
      fen: fens[ply - 1],
      move: move.from + move.to + promotion,
      reply: after.pv,
      best: before.pv,
      before: before.score,
      after: after.score,
    };
  }, [evals, fens, moves, ply, explanation]);

  // The same note for the last move of a tried line. It appears once the
  // engine has finished looking at the position after that move.
  const triedNote = useMemo(() => {
    const count = variation.length;
    if (count === 0) return null;
    const move = variation[count - 1];
    const fenBefore = count > 1 ? variation[count - 2].fen : fens[ply];
    const before = count > 1 ? tried[fenBefore] : evals[ply];
    const after = tried[move.fen];
    if (!before || !after) return null;
    const triedReport = classifyMove(before, after, move, fenBefore);
    if (!triedReport) return null;
    const line = [...fens.slice(0, ply + 1), ...variation.map((item) => item.fen)];
    const linePhases = phasesOf(line);
    const data = explainMove({
      fenBefore,
      move,
      previous: count > 1 ? variation[count - 2] : moves[ply - 1],
      report: triedReport,
      evalBefore: before,
      evalAfter: after,
      history: [...moves.slice(0, ply), ...variation.slice(0, -1)],
      phase: linePhases[linePhases.length - 2],
      tablebase: tables[fenBefore],
    });
    return {
      move,
      report: triedReport,
      fenBefore,
      bestLine: before.lines[0]?.pv ?? [],
      phase: linePhases[linePhases.length - 1],
      text: data ? describeMove(fenBefore, data, moveStyle) : null,
    };
  }, [variation, tried, evals, fens, moves, ply, moveStyle, tables]);

  /** The engine's line ("f4d6", "c7d6", ...) played out from `from`. */
  const lineFrom = (from: string, pv: readonly string[]) => {
    const line: PlayedMove[] = [];
    let position = from;
    for (const uci of pv.slice(0, GUIDE_MOVES)) {
      const move = playMove(
        position,
        uci.slice(0, 2),
        uci.slice(2, 4),
        uci[4] as PromotionPiece | undefined,
      );
      if (!move) break;
      line.push(move);
      position = move.fen;
    }
    return line;
  };

  // Put the engine's line on the board in place of the move being looked
  // at: its first move now, the rest one by one with "Next move".
  const showBetter = () => {
    if (triedNote) {
      const line = lineFrom(triedNote.fenBefore, triedNote.bestLine);
      if (line.length === 0) return;
      const kept = variation.slice(0, -1);
      setGuide([...kept, ...line]);
      setVariation([...kept, line[0]]);
      setTail([]);
    } else if (report) {
      const line = lineFrom(fens[ply - 1], evals[ply - 1]?.lines[0]?.pv ?? []);
      if (line.length === 0) return;
      setReturnPly(ply);
      setPly(ply - 1);
      setGuide(line);
      setVariation([line[0]]);
      setTail([]);
    }
  };

  const badge = useMemo(() => {
    if (triedNote) return { square: triedNote.move.to, ...BADGES[triedNote.report.class] };
    return report ? { square: moves[ply - 1].to, ...BADGES[report.class] } : null;
  }, [triedNote, report, moves, ply]);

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

        <aside className="flex h-[min(85vh,44rem)] w-80 shrink-0 flex-col gap-3">
          {/* How moves are written in the note below */}
          <div className="flex shrink-0 items-center justify-end gap-2 text-xs text-muted">
            <span>{strings.explain.style.label}</span>
            <div className="flex overflow-hidden rounded-md border border-line">
              {(["notation", "words"] as const).map((style) => (
                <button
                  key={style}
                  type="button"
                  aria-pressed={moveStyle === style}
                  onClick={() => chooseStyle(style)}
                  className={`px-2 py-1 ${moveStyle === style ? "bg-accent font-semibold text-background" : "hover:text-foreground"}`}
                >
                  {strings.explain.style[style]}
                </button>
              ))}
            </div>
          </div>
          {/* Verdict on the last move, or the line being tried */}
          <div
            aria-live="polite"
            className="max-h-[55%] shrink-0 overflow-y-auto rounded-md border border-line bg-surface px-4 py-3 text-sm"
          >
            {inVariation ? (
              <>
                <p className="flex items-baseline justify-between gap-2 font-semibold text-accent">
                  {followingGuide ? s.variation.guideLabel : s.variation.label}
                  {followingGuide && (
                    <span className="text-xs font-normal text-muted">
                      {variation.length}/{guide.length}
                    </span>
                  )}
                </p>
                {/* Every tried move is a button: click one to read its note */}
                <p className="mt-1 flex max-h-24 flex-wrap gap-x-1 gap-y-0.5 overflow-y-auto">
                  {[...variation, ...tail].map((move, index, all) => {
                    const shown = index === variation.length - 1;
                    return (
                      <button
                        key={`${index}-${move.san}`}
                        type="button"
                        aria-current={shown ? "step" : undefined}
                        onClick={() => showTried(index + 1)}
                        className={`rounded px-1 ${
                          shown
                            ? "bg-accent font-semibold text-background"
                            : index < variation.length
                              ? "hover:bg-line"
                              : "text-muted hover:bg-line"
                        }`}
                      >
                        {showLine(index === 0 ? fens[ply] : all[index - 1].fen, [move.san], moveStyle)}
                      </button>
                    );
                  })}
                </p>
                <button
                  type="button"
                  onClick={() => goTo(returnPly ?? ply)}
                  className="mt-2 text-accent underline underline-offset-4"
                >
                  {s.variation.back}
                </button>
                <div className="mt-3 border-t border-line pt-3">
                  {triedNote ? (
                    <Explanation
                      san={showMove(triedNote.fenBefore, triedNote.move.san, moveStyle, true)}
                      moveClass={triedNote.report.class}
                      phase={triedNote.phase}
                      text={triedNote.text}
                      onShowBetter={triedNote.text?.better.length ? showBetter : undefined}
                    />
                  ) : (
                    <p className="text-muted">{s.thinking}</p>
                  )}
                </div>
                {/* Under the note: carry on with the engine's line */}
                {onGuide && (
                  <button
                    type="button"
                    onClick={nextGuideMove}
                    className="mt-3 w-full rounded-md bg-accent px-3 py-2 font-semibold text-background transition hover:opacity-90"
                  >
                    {s.variation.next} →
                  </button>
                )}
                {followingGuide && !onGuide && (
                  <p className="mt-3 text-muted">{s.variation.guideEnd}</p>
                )}
              </>
            ) : report ? (
              <Explanation
                san={showMove(fens[ply - 1], moves[ply - 1].san, moveStyle, true)}
                moveClass={report.class}
                phase={phases[ply]}
                text={explanation}
                onShowBetter={explanation?.better.length ? showBetter : undefined}
                plain={{
                  // The move number comes from the position, so games that
                  // start from a set-up position are numbered correctly.
                  move: moveLabel(ply),
                  side: fens[ply - 1].split(" ")[1] === "w" ? "White" : "Black",
                  signedIn,
                  engine,
                }}
              />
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
        <div className="flex flex-wrap items-start gap-4">
          <div className="w-full max-w-sm rounded-md border border-line bg-surface px-4 py-3">
            <AnalysisSummary counts={counts} />
          </div>
          {summary && (
            <div className="min-w-72 flex-1 rounded-md border border-line bg-surface px-4 py-3">
              <GameSummary
                summary={summary}
                initialSide={initialOrientation}
                label={moveLabel}
                onSelect={(target) => {
                  goTo(target);
                  // The summary sits below the board: bring the board back into view.
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
