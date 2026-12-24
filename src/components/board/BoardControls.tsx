import { strings } from "@/lib/strings";

interface BoardControlsProps {
  ply: number;
  totalPlies: number;
  onGoTo: (ply: number) => void;
  onFlip: () => void;
  /** Leave out to hide the "New game" button. */
  onNewGame?: () => void;
  /** Bigger buttons, for the review screen where stepping is the main action. */
  large?: boolean;
}

const baseClass =
  "rounded-md border border-line bg-surface font-medium transition hover:border-accent disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line";

export function BoardControls({
  ply,
  totalPlies,
  onGoTo,
  onFlip,
  onNewGame,
  large = false,
}: BoardControlsProps) {
  const atStart = ply === 0;
  const atEnd = ply === totalPlies;
  const s = strings.board.controls;
  const buttonClass = `${baseClass} ${large ? "px-5 py-2.5 text-lg" : "px-3 py-2 text-sm"}`;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={buttonClass} disabled={atStart} onClick={() => onGoTo(0)} aria-label={s.first} title={s.first}>
        ⏮
      </button>
      <button type="button" className={buttonClass} disabled={atStart} onClick={() => onGoTo(ply - 1)} aria-label={s.previous} title={s.previous}>
        ◀
      </button>
      <button type="button" className={buttonClass} disabled={atEnd} onClick={() => onGoTo(ply + 1)} aria-label={s.next} title={s.next}>
        ▶
      </button>
      <button type="button" className={buttonClass} disabled={atEnd} onClick={() => onGoTo(totalPlies)} aria-label={s.last} title={s.last}>
        ⏭
      </button>
      <span className="flex-1" />
      <button type="button" className={`${baseClass} px-3 py-2 text-sm`} onClick={onFlip}>
        {s.flip}
      </button>
      {onNewGame && (
        <button type="button" className={buttonClass} onClick={onNewGame} disabled={totalPlies === 0}>
          {s.newGame}
        </button>
      )}
    </div>
  );
}
