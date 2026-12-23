"use client";

// Thin React wrapper around chessground (the Lichess board).
// chessground draws the board and handles dragging; it knows nothing about
// the rules. We tell it which moves are legal and it reports what the user did.
import { useEffect, useRef } from "react";
import { Chessground } from "chessground";
import type { Api } from "chessground/api";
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

  return <div ref={containerRef} className="h-full w-full" />;
}
