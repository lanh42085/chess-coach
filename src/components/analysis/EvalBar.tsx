import type { Color } from "@/lib/chess/game";
import type { Score } from "@/lib/analysis/types";
import { formatScore, whiteWinPercent } from "@/lib/analysis/winChance";

interface EvalBarProps {
  /** Null while the engine has not looked at this position yet. */
  score: Score | null;
  /** Which side is at the bottom of the board; the bar follows it. */
  orientation: Color;
}

/** The vertical bar beside the board: the white part is White's chances. */
export function EvalBar({ score, orientation }: EvalBarProps) {
  const white = score ? whiteWinPercent(score) : 50;
  const whiteAtBottom = orientation === "white";
  return (
    <div
      className="relative w-6 shrink-0 overflow-hidden rounded bg-[#403d39]"
      role="img"
      aria-label={score ? formatScore(score) : undefined}
    >
      <div
        className={`absolute inset-x-0 bg-[#f0eee9] transition-[height] duration-300 ${
          whiteAtBottom ? "bottom-0" : "top-0"
        }`}
        style={{ height: `${white}%` }}
      />
      {score && (
        <span
          className={`absolute inset-x-0 text-center text-[10px] font-semibold ${
            // Put the number on the side that is ahead, in a readable colour.
            white >= 50
              ? `text-[#403d39] ${whiteAtBottom ? "bottom-1" : "top-1"}`
              : `text-[#f0eee9] ${whiteAtBottom ? "top-1" : "bottom-1"}`
          }`}
        >
          {formatScore(score).replace(/^[+-]/, "")}
        </span>
      )}
    </div>
  );
}
