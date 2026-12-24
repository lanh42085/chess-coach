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

class Engine {
  private worker: Worker;
  private ready: Promise<void>;
  private listener: ((line: string) => void) | null = null;
  // Requests wait in line: the engine can only think about one position.
  private queue: Promise<unknown> = Promise.resolve();
  private currentLines = 1;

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

  analyze(fen: string, options: AnalyzeOptions): Promise<PositionEval> {
    const run = async (): Promise<PositionEval> => {
      await this.ready;
      if (options.signal?.aborted) throw new DOMException("Aborted", "AbortError");
      if (options.lines !== this.currentLines) {
        this.send(`setoption name MultiPV value ${options.lines}`);
        this.currentLines = options.lines;
      }

      const turn = turnOf(fen);
      let depth = 0;
      let lines: EngineLine[] = [];
      // Lines of the depth the engine is working on right now.
      let pending: EngineLine[] = [];
      let pendingDepth = 0;

      return new Promise<PositionEval>((resolve, reject) => {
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
          if (parseBestMove(line) !== null) {
            this.listener = null;
            options.signal?.removeEventListener("abort", stop);
            if (options.signal?.aborted) {
              reject(new DOMException("Aborted", "AbortError"));
            } else {
              commit();
              resolve({ depth, lines });
            }
          }
        };
        this.send(`position fen ${fen}`);
        this.send(`go depth ${options.depth}`);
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
