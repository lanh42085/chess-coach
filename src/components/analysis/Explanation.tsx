import { useState } from "react";
import type { MoveClass } from "@/lib/analysis/types";
import type { ExplanationText } from "@/lib/explain/describe";
import type { Phase } from "@/lib/explain/phase";
import { commentKey, fetchComment, savedComment, type Ask } from "@/lib/llm/client";
import { notesFor } from "@/lib/llm/notes";
import type { ReasonRequest } from "@/lib/llm/reason";
import { strings } from "@/lib/strings";

const s = strings.explain;

const CLASS_COLORS: Record<MoveClass, string> = {
  best: "text-accent",
  good: "",
  inaccuracy: "text-inaccuracy",
  mistake: "text-mistake",
  blunder: "text-danger",
};

const WEAK = new Set<MoveClass>(["inaccuracy", "mistake", "blunder"]);

interface ExplanationProps {
  san: string;
  moveClass: MoveClass;
  phase: Phase;
  /** Null while the engine has not reached this move yet. */
  text: ExplanationText | null;
  /** Plays the better move on the board; the button is hidden without it. */
  onShowBetter?: () => void;
  /**
   * Who moved and the move with its number ("18. Bxb6"). With it, a weak
   * move gets the "plain words" button; without it there is no AI wording.
   */
  plain?: {
    move: string;
    side: "White" | "Black";
    signedIn: boolean;
    /**
     * The position and the engine's lines, for a weak move with no lesson:
     * the AI is then asked for the reason instead of a rewording.
     */
    engine?: Pick<ReasonRequest, "fen" | "move" | "reply" | "best" | "before" | "after"> | null;
  };
}

function Part({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section className="mt-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{heading}</h3>
      <div className="mt-0.5">{children}</div>
    </section>
  );
}

type Wording =
  | { state: "idle" | "loading" }
  | { state: "done"; comment: string }
  | { state: "error"; error: "limit" | "failed" };

/**
 * Parts 1 and 2 of the note. For a weak move a signed-in player can ask for
 * them in plain words: the language model rewrites these same sentences and
 * its comment takes their place.
 */
function Notes({
  text,
  ask: request,
  signedIn,
}: {
  text: ExplanationText;
  ask: Ask | null;
  signedIn: boolean;
}) {
  // A reason adds to our notes; a rewording takes their place.
  const why = request !== null && "reason" in request;
  // A comment written earlier for the same notes is shown at once, for free.
  const [wording, setWording] = useState<Wording>(() => {
    const saved = request ? savedComment(request) : null;
    return saved ? { state: "done", comment: saved } : { state: "idle" };
  });
  const [original, setOriginal] = useState(false);

  async function ask() {
    if (!request) return;
    setWording({ state: "loading" });
    const result = await fetchComment(request);
    if ("comment" in result) setWording({ state: "done", comment: result.comment });
    else setWording({ state: "error", error: result.error === "limit" ? "limit" : "failed" });
  }

  const done = wording.state === "done";
  return (
    <>
      {done && (
        <Part heading={why ? s.plain.whyHeading : s.plain.heading}>
          <p>{wording.comment}</p>
          <p className="mt-1 text-xs text-muted">
            {why ? s.plain.whyNote : s.plain.note}{" "}
            {!original && !why && (
              <button
                type="button"
                onClick={() => setOriginal(true)}
                className="underline underline-offset-2"
              >
                {s.plain.original}
              </button>
            )}
          </p>
        </Part>
      )}
      {(!done || original || why) && (
        <>
          <Part heading={s.headings.happened}>
            {text.happened
              // Once the AI has given the reason, our "no simple reason" is out of date.
              .filter((sentence) => !(done && why && sentence === s.noReason))
              .map((sentence) => (
                <p key={sentence}>{sentence}</p>
              ))}
          </Part>
          {text.principle && (
            <Part heading={s.headings.idea}>
              <p className="font-medium">{text.principle}</p>
            </Part>
          )}
        </>
      )}
      {request && !done && (
        <div className="mt-2">
          {signedIn ? (
            <button
              type="button"
              onClick={ask}
              disabled={wording.state === "loading"}
              className="rounded-md border border-line px-3 py-1.5 font-medium text-accent transition hover:border-accent disabled:opacity-60"
            >
              {wording.state === "loading" ? s.plain.loading : why ? s.plain.whyButton : s.plain.button}
            </button>
          ) : (
            <p className="text-xs text-muted">{s.plain.guest}</p>
          )}
          {wording.state === "error" && (
            <p className="mt-1 text-xs text-muted" role="status">
              {wording.error === "limit" ? s.plain.limit : s.plain.failed}
            </p>
          )}
        </div>
      )}
    </>
  );
}

/** The coach's note on one move: what happened, the idea, the better move, a question. */
export function Explanation({ san, moveClass, phase, text, onShowBetter, plain }: ExplanationProps) {
  const verdict = strings.analysis.classes[moveClass];
  const notes =
    plain && text
      ? notesFor({ move: plain.move, side: plain.side, verdict, phase: s.phases[phase] }, text)
      : null;
  // What the AI can be asked about this move: our notes in plain words when
  // the rules found a lesson; the reason itself when they found none.
  let ask: Ask | null = notes ? { notes } : null;
  if (!ask && plain?.engine && text && WEAK.has(moveClass) && !text.alternative) {
    ask = {
      reason: {
        ...plain.engine,
        verdict,
        phase: s.phases[phase],
        // "No simple reason" is our own shrug, not a fact about the game.
        noticed: text.happened.filter((sentence) => sentence !== s.noReason),
      },
    };
  }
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
          {/* The key gives every move its own state: a new move starts fresh */}
          <Notes
            key={ask ? commentKey(ask) : "none"}
            text={text}
            ask={ask}
            signedIn={plain?.signedIn ?? false}
          />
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
