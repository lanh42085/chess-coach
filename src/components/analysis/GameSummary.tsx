"use client";

// The end-of-game summary for one side: where the weak moves fell, the
// moves that cost the most, and the lessons to take away. Every move shown
// is a button that jumps to it on the board.
import { Fragment, useState } from "react";
import type { MoveClass } from "@/lib/analysis/types";
import type { Color } from "@/lib/chess/game";
import type { Phase } from "@/lib/explain/phase";
import type { GameSummary as Summary, WeakMove } from "@/lib/explain/summary";
import { strings } from "@/lib/strings";

const s = strings.analysis.recap;
const PHASES: Phase[] = ["opening", "middlegame", "endgame"];
const CLASS_COLOR: Partial<Record<MoveClass, string>> = {
  inaccuracy: "text-inaccuracy",
  mistake: "text-mistake",
  blunder: "text-danger",
};
/** How many lessons to list: a short list is one a player can act on. */
const MAX_THEMES = 3;

interface GameSummaryProps {
  summary: Summary;
  /** The side shown first. */
  initialSide: Color;
  /** "12. Nf3" for a move of the game. */
  label: (ply: number) => string;
  onSelect: (ply: number) => void;
}

export function GameSummary({ summary, initialSide, label, onSelect }: GameSummaryProps) {
  const [side, setSide] = useState<Color>(initialSide);
  const data = summary[side];

  const moveButton = (move: WeakMove) => (
    <button
      key={move.ply}
      type="button"
      onClick={() => onSelect(move.ply)}
      className="rounded px-1 font-semibold underline decoration-line underline-offset-4 hover:bg-line"
    >
      {label(move.ply)}
    </button>
  );

  return (
    <section className="flex flex-col gap-3 text-sm">
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">{s.heading}</h2>
        <div className="flex overflow-hidden rounded-md border border-line text-xs">
          {(["white", "black"] as const).map((color) => (
            <button
              key={color}
              type="button"
              aria-pressed={side === color}
              onClick={() => setSide(color)}
              className={`px-2 py-1 ${side === color ? "bg-accent font-semibold text-background" : "text-muted hover:text-foreground"}`}
            >
              {strings.analysis.summary[color]}
            </button>
          ))}
        </div>
      </header>

      {data.weak.length === 0 ? (
        <p className="text-muted">{s.clean}</p>
      ) : (
        <>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{s.where}</h3>
            <p className="mt-1 flex flex-wrap gap-x-4">
              {PHASES.map((phase) => (
                <span key={phase} className={data.byPhase[phase] === 0 ? "text-muted" : ""}>
                  {strings.explain.phases[phase]}{" "}
                  <span className="font-semibold tabular-nums">{data.byPhase[phase]}</span>
                </span>
              ))}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{s.key}</h3>
            <ol className="mt-1 flex flex-col gap-0.5">
              {data.key.map((move) => (
                <li key={move.ply} className="flex items-baseline gap-2">
                  {moveButton(move)}
                  <span className={CLASS_COLOR[move.class]}>
                    {strings.analysis.classes[move.class]}
                  </span>
                  <span className="text-muted">
                    {strings.explain.phases[move.phase].toLowerCase()}
                  </span>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{s.lessons}</h3>
            {data.themes.length === 0 ? (
              <p className="mt-1 text-muted">{s.noLessons}</p>
            ) : (
              <ul className="mt-1 flex flex-col gap-2">
                {data.themes.slice(0, MAX_THEMES).map((theme) => (
                  <li key={theme.tag}>
                    <p>{strings.explain.lessons[theme.tag].principle}</p>
                    <p className="text-muted">
                      {theme.moves.length === 1
                        ? s.once
                        : s.times.replace("{count}", String(theme.moves.length))}{" "}
                      {theme.moves.map((move) => (
                        <Fragment key={move.ply}>{moveButton(move)} </Fragment>
                      ))}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            {data.unexplained > 0 && data.themes.length > 0 && (
              <p className="mt-2 text-xs text-muted">
                {(data.unexplained === 1 ? s.unexplainedOne : s.unexplained).replace(
                  "{count}",
                  String(data.unexplained),
                )}
              </p>
            )}
          </div>

          {data.themes.length > 0 && (
            <div className="rounded-md border border-line px-3 py-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{s.next}</h3>
              <p className="mt-1">
                {s.ask} <span className="font-semibold">{strings.explain.lessons[data.themes[0].tag].question}</span>
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
