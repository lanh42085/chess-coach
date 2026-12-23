"use client";

import { useEffect, useRef } from "react";
import type { PlayedMove } from "@/lib/chess/game";
import { strings } from "@/lib/strings";

interface MoveListProps {
  moves: readonly PlayedMove[];
  /** Number of half-moves currently shown on the board. */
  ply: number;
  onSelect: (ply: number) => void;
  /** Number of the first move; not 1 when the game starts from a set-up position. */
  firstMoveNumber?: number;
  /** True when Black makes the first move in the list. */
  blackStarts?: boolean;
}

export function MoveList({
  moves,
  ply,
  onSelect,
  firstMoveNumber = 1,
  blackStarts = false,
}: MoveListProps) {
  const activeRef = useRef<HTMLButtonElement>(null);

  // Keep the highlighted move visible when the list is longer than its box.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [ply]);

  if (moves.length === 0) {
    return <p className="p-4 text-sm text-muted">{strings.board.noMoves}</p>;
  }

  // Group half-moves into rows: "1. e4 e5", "2. Nf3 Nc6", ...
  // If Black moves first (a set-up position), the first row starts with a gap.
  const offset = blackStarts ? 1 : 0;
  const rows: { number: number; white?: number; black?: number }[] = [];
  moves.forEach((_, index) => {
    const slot = index + offset;
    const rowIndex = Math.floor(slot / 2);
    rows[rowIndex] ??= { number: firstMoveNumber + rowIndex };
    if (slot % 2 === 0) rows[rowIndex].white = index + 1;
    else rows[rowIndex].black = index + 1;
  });

  const moveButton = (movePly: number) => {
    const active = movePly === ply;
    return (
      <button
        ref={active ? activeRef : undefined}
        type="button"
        onClick={() => onSelect(movePly)}
        aria-current={active ? "step" : undefined}
        className={`rounded px-2 py-1 text-left font-medium ${
          active ? "bg-accent text-background" : "hover:bg-line"
        }`}
      >
        {moves[movePly - 1].san}
      </button>
    );
  };

  return (
    <ol className="grid grid-cols-[2.5rem_1fr_1fr] content-start gap-y-0.5 p-2 text-sm">
      {rows.map((row) => (
        <li key={row.number} className="contents">
          <span className="py-1 pr-2 text-right tabular-nums text-muted">
            {row.number}.
          </span>
          {row.white ? moveButton(row.white) : <span className="px-2 py-1 text-muted">…</span>}
          {row.black ? moveButton(row.black) : <span />}
        </li>
      ))}
    </ol>
  );
}
