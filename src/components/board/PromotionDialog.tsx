"use client";

import { useEffect } from "react";
import type { Color, PromotionPiece } from "@/lib/chess/game";
import { strings } from "@/lib/strings";

interface PromotionDialogProps {
  color: Color;
  onChoose: (piece: PromotionPiece) => void;
  onCancel: () => void;
}

const glyphs: Record<Color, Record<PromotionPiece, string>> = {
  white: { q: "♕", r: "♖", b: "♗", n: "♘" },
  black: { q: "♛", r: "♜", b: "♝", n: "♞" },
};

const order: PromotionPiece[] = ["q", "r", "b", "n"];

/** Shown over the board when a pawn reaches the last rank. */
export function PromotionDialog({ color, onChoose, onCancel }: PromotionDialogProps) {
  // Escape closes the dialog and puts the pawn back.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div
      className="absolute inset-0 z-10 flex items-center justify-center bg-black/50"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={strings.board.promotion.title}
        className="rounded-xl border border-line bg-surface p-4 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="mb-3 text-center text-sm font-medium">
          {strings.board.promotion.title}
        </p>
        <div className="flex gap-2">
          {order.map((piece, index) => (
            <button
              key={piece}
              type="button"
              autoFocus={index === 0}
              onClick={() => onChoose(piece)}
              aria-label={strings.board.promotion.pieces[piece]}
              title={strings.board.promotion.pieces[piece]}
              className="h-16 w-16 rounded-lg border border-line text-5xl leading-none transition hover:border-accent hover:bg-line"
            >
              {glyphs[color][piece]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
