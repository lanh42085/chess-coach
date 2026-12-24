import type { MoveClass } from "@/lib/analysis/types";
import type { ExplanationText } from "@/lib/explain/describe";
import type { Phase } from "@/lib/explain/phase";
import { strings } from "@/lib/strings";

const s = strings.explain;

const CLASS_COLORS: Record<MoveClass, string> = {
  best: "text-accent",
  good: "",
  inaccuracy: "text-inaccuracy",
  mistake: "text-mistake",
  blunder: "text-danger",
};

interface ExplanationProps {
  san: string;
  moveClass: MoveClass;
  phase: Phase;
  /** Null while the engine has not reached this move yet. */
  text: ExplanationText | null;
  /** Plays the better move on the board; the button is hidden without it. */
  onShowBetter?: () => void;
}

function Part({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section className="mt-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{heading}</h3>
      <div className="mt-0.5">{children}</div>
    </section>
  );
}

/** The coach's note on one move: what happened, the idea, the better move, a question. */
export function Explanation({ san, moveClass, phase, text, onShowBetter }: ExplanationProps) {
  return (
    <>
      <p className="flex items-baseline justify-between gap-2">
        <span className={`font-semibold ${CLASS_COLORS[moveClass]}`}>
          {san}: {strings.analysis.classes[moveClass]}
        </span>
        <span className="text-xs text-muted">{s.phases[phase]}</span>
      </p>
      {text && (
        <>
          <Part heading={s.headings.happened}>
            {text.happened.map((sentence) => (
              <p key={sentence}>{sentence}</p>
            ))}
          </Part>
          {text.principle && (
            <Part heading={s.headings.idea}>
              <p className="font-medium">{text.principle}</p>
            </Part>
          )}
          {text.better.length > 0 && (
            <Part heading={text.alternative ? s.headings.alternative : s.headings.better}>
              {/* The move first, then the button, then the reasons */}
              <p>{text.better[0]}</p>
              {onShowBetter && (
                <button
                  type="button"
                  onClick={onShowBetter}
                  className="my-1.5 rounded-md border border-line px-3 py-1.5 font-medium text-accent transition hover:border-accent"
                >
                  {s.better.show}
                </button>
              )}
              {text.better.slice(1).map((sentence) => (
                <p key={sentence}>{sentence}</p>
              ))}
            </Part>
          )}
          {text.question && (
            <Part heading={s.headings.ask}>
              <p className="italic">{text.question}</p>
            </Part>
          )}
        </>
      )}
    </>
  );
}
