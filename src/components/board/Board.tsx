"use client";

// Thin React wrapper around chessground (the Lichess board).
// chessground draws the board and handles dragging; it knows nothing about
// the rules. We tell it which moves are legal and it reports what the user did.
import { useEffect, useRef } from "react";
import { Chessground } from "chessground";
import type { Api } from "chessground/api";
import type { DrawShape } from "chessground/draw";
import type { Key } from "chessground/types";
import "chessground/assets/chessground.base.css";
import "chessground/assets/chessground.brown.css";
import "chessground/assets/chessground.cburnett.css";
import type { Color } from "@/lib/chess/game";

interface BoardProps {
  /** Position to show. */
  fen: string;
  /** Which side is at the bottom. */
  orientation: Color;
  turnColor: Color;
  /** Legal moves: from-square -> list of to-squares. */
  destinations: Map<string, string[]>;
  inCheck: boolean;
  /** Squares of the last move, highlighted on the board. */
  lastMove?: [string, string];
  /** Called after the user drops a piece on a legal square. */
  onMove: (from: string, to: string) => void;
  /**
   * Change this number to force the board back to `fen`, e.g. after the
   * user cancels a promotion and the pawn must return to where it was.
   */
  syncToken: number;
  /** Arrows drawn on the board, e.g. the engine's best move. Without `to`: a circle. */
  arrows?: readonly { from: string; to?: string; brush?: string }[];
  /** A small round mark on one square, e.g. "??" on the piece that just moved. */
  badge?: { square: string; text: string; color: string } | null;
}

export function Board({
  fen,
  orientation,
  turnColor,
  destinations,
  inCheck,
  lastMove,
  onMove,
  syncToken,
  arrows,
  badge,
}: BoardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<Api | null>(null);

  // Create the board once when the component appears, remove it when it goes.
  useEffect(() => {
    if (!containerRef.current) return;
    const api = Chessground(containerRef.current, {
      premovable: { enabled: false },
      drawable: { enabled: true },
    });
    apiRef.current = api;
    return () => {
      api.destroy();
      apiRef.current = null;
    };
  }, []);

  // Push the current position to the board whenever anything changes.
  useEffect(() => {
    apiRef.current?.set({
      fen,
      orientation,
      turnColor,
      check: inCheck,
      lastMove: lastMove as Key[] | undefined,
      movable: {
        free: false, // only the moves listed in `dests` are allowed
        color: turnColor,
        dests: destinations as Map<Key, Key[]>,
        showDests: true,
        rookCastle: false, // castle by moving the king two squares
        events: { after: onMove },
      },
    });
  }, [fen, orientation, turnColor, destinations, inCheck, lastMove, onMove, syncToken]);

  // Arrows and the badge are separate from the position, so they get their own effect.
  useEffect(() => {
    const shapes: DrawShape[] = (arrows ?? []).map((arrow) => ({
      orig: arrow.from as Key,
      dest: arrow.to as Key | undefined,
      brush: arrow.brush ?? "green",
    }));
    if (badge) {
      // chessground draws this SVG in a 100 x 100 box over the square;
      // the circle sits in the top-right corner, like a sticker on the piece.
      shapes.push({
        orig: badge.square as Key,
        customSvg: {
          html:
            `<circle cx="80" cy="20" r="19" fill="${badge.color}" stroke="#fff" stroke-width="3"/>` +
            `<text x="80" y="29" text-anchor="middle" font-size="25" font-weight="700" ` +
            `font-family="sans-serif" fill="#fff">${badge.text}</text>`,
        },
      });
    }
    apiRef.current?.setAutoShapes(shapes);
  }, [arrows, badge]);

  return <div ref={containerRef} className="h-full w-full" />;
}
