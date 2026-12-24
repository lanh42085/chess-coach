"use client";

import { positionScore } from "@/lib/analysis/classify";
import type { MoveReport, PositionEval } from "@/lib/analysis/types";
import { whiteWinPercent } from "@/lib/analysis/winChance";
import { strings } from "@/lib/strings";

interface EvalGraphProps {
  evals: readonly (PositionEval | undefined)[];
  reports: readonly (MoveReport | null)[];
  ply: number;
  onSelect: (ply: number) => void;
}

const WIDTH = 600;
const HEIGHT = 90;
const DOT_COLORS: Record<string, string> = {
  inaccuracy: "var(--inaccuracy)",
  mistake: "var(--mistake)",
  blunder: "var(--danger)",
};

/** The game at a glance: White's winning chances after every move. */
export function EvalGraph({ evals, reports, ply, onSelect }: EvalGraphProps) {
  const last = Math.max(1, evals.length - 1);
  const x = (index: number) => (index / last) * WIDTH;
  const y = (percent: number) => HEIGHT - (percent / 100) * HEIGHT;

  // Only positions the engine has finished get a point.
  const points: { index: number; percent: number }[] = [];
  evals.forEach((evaluation, index) => {
    const score = evaluation && positionScore(evaluation);
    if (score) points.push({ index, percent: whiteWinPercent(score) });
  });

  const line = points.map((p) => `${x(p.index)},${y(p.percent)}`).join(" ");
  const lastPoint = points[points.length - 1];
  // The white area: under the line down to the bottom edge.
  const area = lastPoint ? `0,${HEIGHT} ${line} ${x(lastPoint.index)},${HEIGHT}` : "";

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={strings.analysis.graphLabel}
      className="h-24 w-full cursor-pointer rounded-md border border-line bg-[#403d39]"
      onClick={(event) => {
        // Where in the width was the click? Jump to the nearest move.
        const box = event.currentTarget.getBoundingClientRect();
        const share = (event.clientX - box.left) / box.width;
        onSelect(Math.round(share * last));
      }}
    >
      <title>{strings.analysis.graphLabel}</title>
      {area && <polygon points={area} fill="#f0eee9" />}
      <line x1={0} x2={WIDTH} y1={HEIGHT / 2} y2={HEIGHT / 2} stroke="#8a857c" strokeWidth={1} />
      {reports.map((report, index) => {
        const color = report && DOT_COLORS[report.class];
        const score = evals[index + 1] && positionScore(evals[index + 1] as PositionEval);
        if (!color || !score) return null;
        return (
          <circle
            key={index}
            cx={x(index + 1)}
            cy={y(whiteWinPercent(score))}
            r={3.5}
            fill={color}
            stroke="#1c1b19"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        );
      })}
      <line x1={x(ply)} x2={x(ply)} y1={0} y2={HEIGHT} stroke="var(--accent)" strokeWidth={2} />
    </svg>
  );
}
