// Endgame tablebases: for positions with few pieces the result is known for
// certain, not estimated. The data comes from the Lichess tablebase server
// (Syzygy tables); the browser asks our own route, which asks Lichess.

/** Win, draw or loss for the side the value is about. */
export type Wdl = "win" | "draw" | "loss";

export interface TableMove {
  /** The result for the side that plays this move. */
  result: Wdl | null;
  /** Half-moves until checkmate when this move is played; null if unknown. */
  mateIn: number | null;
}

export interface Tablebase {
  /** The result for the side to move, with best play. */
  result: Wdl | null;
  /** Half-moves until checkmate with best play; null if unknown. */
  mateIn: number | null;
  /** Every legal move, by engine notation ("e2e4"). */
  moves: Record<string, TableMove>;
}

/** The tables cover positions with at most this many pieces, kings included. */
export const TABLEBASE_MEN = 7;

/** How many pieces are on the board. */
export function menOf(fen: string): number {
  return (fen.split(" ")[0].match(/[a-z]/gi) ?? []).length;
}

/** Is this a position the tablebase can answer? */
export function inTablebase(fen: string): boolean {
  const men = menOf(fen);
  return men >= 3 && men <= TABLEBASE_MEN;
}

// Under the fifty-move rule a "cursed win" cannot be forced and a "blessed
// loss" can be held, so both count as draws. "maybe" and "unknown" stay open.
const CATEGORY: Record<string, Wdl> = {
  win: "win",
  "syzygy-win": "win",
  "cursed-win": "draw",
  draw: "draw",
  "blessed-loss": "draw",
  "syzygy-loss": "loss",
  loss: "loss",
};
const FLIP: Record<Wdl, Wdl> = { win: "loss", draw: "draw", loss: "win" };

/** The server sends 0 for a draw; only a real distance to mate counts. */
const plies = (value: unknown): number | null =>
  typeof value === "number" && value !== 0 ? Math.abs(value) : null;

/** Turn the server's answer into our own shape; null when it is not one. */
export function parseTablebase(raw: unknown): Tablebase | null {
  if (typeof raw !== "object" || raw === null) return null;
  const data = raw as { category?: unknown; dtm?: unknown; moves?: unknown };
  if (typeof data.category !== "string" || !Array.isArray(data.moves)) return null;

  const moves: Record<string, TableMove> = {};
  for (const item of data.moves as { uci?: unknown; category?: unknown; dtm?: unknown }[]) {
    if (typeof item?.uci !== "string" || typeof item.category !== "string") continue;
    // The server describes the position after the move, from the opponent's
    // side; we store what the move means for the player who makes it.
    const theirs = CATEGORY[item.category] ?? null;
    // A move that gives mate itself has distance 0 afterwards.
    const after = item.dtm === 0 && theirs === "loss" ? 0 : plies(item.dtm);
    moves[item.uci] = {
      result: theirs ? FLIP[theirs] : null,
      mateIn: after === null || theirs === "draw" ? null : after + 1,
    };
  }
  return { result: CATEGORY[data.category] ?? null, mateIn: plies(data.dtm), moves };
}

const cache = new Map<string, Promise<Tablebase | null>>();

/** Ask our server for a position; null when it is not covered or fails. */
export function fetchTablebase(fen: string): Promise<Tablebase | null> {
  if (!inTablebase(fen)) return Promise.resolve(null);
  const known = cache.get(fen);
  if (known) return known;
  const request = fetch(`/api/tablebase?fen=${encodeURIComponent(fen)}`)
    .then((response) => (response.ok ? response.json() : null))
    .then((body: Tablebase | null) => (body && typeof body === "object" && "moves" in body ? body : null))
    .catch(() => null);
  cache.set(fen, request);
  return request;
}
