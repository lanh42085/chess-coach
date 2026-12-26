"use client";

// Runs Stockfish in a Web Worker: a separate thread, so the page stays
// responsive while the engine thinks. We send it text commands and read the
// text lines it answers with (see ./uci.ts).
import { turnOf } from "@/lib/chess/game";
import type { EngineLine, PositionEval } from "@/lib/analysis/types";
import { parseBestMove, parseInfo, toWhiteScore } from "./uci";

const ENGINE_URL = "/engine/stockfish-19-lite-single.js";

export interface AnalyzeOptions {
  depth: number;
  /** How many alternative lines to report. */
  lines: number;
  /** Lets the caller give up, e.g. when the user moves to another position. */
  signal?: AbortSignal;
  /** Called every time the engine finishes a deeper look. */
  onUpdate?: (evaluation: PositionEval) => void;
}

export interface ChooseOptions {
  /** Stop after looking this many half-moves ahead... */
  depth?: number;
  /** ...or after thinking this many milliseconds. One of the two is needed. */
  movetime?: number;
  lines: number;
  /**
   * Play at about this Elo (Stockfish's UCI_Elo, 1320 to 3190). Leave out
   * for full strength.
   */
  elo?: number;
  signal?: AbortSignal;
}

class Engine {
  private worker: Worker;
  private ready: Promise<void>;
  private listener: ((line: string) => void) | null = null;
  // Requests wait in line: the engine can only think about one position.
  private queue: Promise<unknown> = Promise.resolve();
  private currentLines = 1;
  // The Elo the engine is limited to right now; null = full strength.
  private currentElo: number | null = null;

  constructor() {
    this.worker = new Worker(ENGINE_URL);
    this.worker.onmessage = (event: MessageEvent) => {
      if (typeof event.data === "string") this.listener?.(event.data);
    };
    this.ready = this.command("uci", "uciok").then(() => this.command("isready", "readyok"));
  }

  private send(text: string) {
    this.worker.postMessage(text);
  }

  /** Send a command and wait until a line starting with `until` comes back. */
  private command(text: string, until: string): Promise<void> {
    return new Promise((resolve) => {
      this.listener = (line) => {
        if (line.startsWith(until)) {
          this.listener = null;
          resolve();
        }
      };
      this.send(text);
    });
  }

  /** What the engine thinks of a position, at full strength. */
  analyze(fen: string, options: AnalyzeOptions): Promise<PositionEval> {
    return this.search(fen, options).then(({ depth, lines }) => ({
      depth,
      lines,
    }));
  }

  /**
   * A move to play against a person. `best` is the move the engine settles
   * on: with an Elo limit it deliberately is not always its strongest line.
   */
  chooseMove(fen: string, options: ChooseOptions): Promise<{ best: string | null; lines: EngineLine[] }> {
    return this.search(fen, options).then(({ best, lines }) => ({ best, lines }));
  }

  private search(
    fen: string,
    options: Omit<AnalyzeOptions, "depth"> & Pick<ChooseOptions, "depth" | "movetime" | "elo">,
  ): Promise<PositionEval & { best: string | null }> {
    const run = async (): Promise<PositionEval & { best: string | null }> => {
      await this.ready;
      if (options.signal?.aborted) throw new DOMException("Aborted", "AbortError");
      if (options.lines !== this.currentLines) {
        this.send(`setoption name MultiPV value ${options.lines}`);
        this.currentLines = options.lines;
      }
      // Set on every change, so a review after a game is back at full strength.
      const elo = options.elo ?? null;
      if (elo !== this.currentElo) {
        this.send(`setoption name UCI_LimitStrength value ${elo !== null}`);
        if (elo !== null) this.send(`setoption name UCI_Elo value ${elo}`);
        this.currentElo = elo;
      }

      const turn = turnOf(fen);
      let depth = 0;
      let lines: EngineLine[] = [];
      // Lines of the depth the engine is working on right now.
      let pending: EngineLine[] = [];
      let pendingDepth = 0;

      return new Promise<PositionEval & { best: string | null }>((resolve, reject) => {
        const stop = () => this.send("stop");
        options.signal?.addEventListener("abort", stop, { once: true });

        // The engine reports a depth line by line (best line first). When a
        // line of the next depth arrives, the previous depth is complete.
        const commit = () => {
          const complete = pending.filter(Boolean);
          if (complete.length === 0) return;
          depth = pendingDepth;
          lines = complete;
          options.onUpdate?.({ depth, lines });
        };

        this.listener = (line) => {
          const info = parseInfo(line);
          if (info) {
            if (info.depth !== pendingDepth) {
              commit();
              pendingDepth = info.depth;
              pending = [];
            }
            pending[info.multipv - 1] = {
              score: toWhiteScore(info.score, turn),
              pv: info.pv.slice(0, 10),
            };
            return;
          }
          const best = parseBestMove(line);
          if (best !== null) {
            this.listener = null;
            options.signal?.removeEventListener("abort", stop);
            if (options.signal?.aborted) {
              reject(new DOMException("Aborted", "AbortError"));
            } else {
              commit();
              resolve({ depth, lines, best: best === "(none)" ? null : best });
            }
          }
        };
        this.send(`position fen ${fen}`);
        this.send(options.movetime ? `go movetime ${options.movetime}` : `go depth ${options.depth ?? 1}`);
      });
    };

    // Chain onto the queue; a failed request must not block the next one.
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => undefined);
    return result;
  }
}

let engine: Engine | null = null;

/** The one shared engine, started the first time it is needed. */
export function getEngine(): Engine {
  engine ??= new Engine();
  return engine;
}
