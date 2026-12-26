// Let neighbouring levels play each other, to check that each level really
// is stronger than the one below it. Run from the project folder:
//   node scripts/levels/match.mjs [--games=10]
// Uses the same engine file and the same move picker as the app.
import { spawn } from "node:child_process";
import { Chess } from "chess.js";
import { LEVELS, pickMove } from "../../src/lib/play/levels.ts";

const games = Number(process.argv.find((arg) => arg.startsWith("--games="))?.slice(8)) || 10;
const MAX_PLIES = 240;

/** A minimal driver for the engine's text protocol. */
class Engine {
  constructor() {
    this.child = spawn(process.execPath, ["stockfish-19-lite-single.js"], { cwd: "public/engine" });
    this.buffer = "";
    this.waiting = null;
    this.child.stdout.on("data", (chunk) => {
      this.buffer += chunk;
      const lines = this.buffer.split(/\r?\n/);
      this.buffer = lines.pop();
      for (const line of lines) this.waiting?.(line);
    });
    this.multipv = 1;
    this.skill = 20;
  }
  send(text) {
    this.child.stdin.write(`${text}\n`);
  }
  until(prefix, text) {
    return new Promise((resolve) => {
      this.waiting = (line) => {
        if (line.startsWith(prefix)) {
          this.waiting = null;
          resolve();
        }
      };
      this.send(text);
    });
  }
  async start() {
    await this.until("uciok", "uci");
    await this.until("readyok", "isready");
  }
  search(fen, level) {
    if (level.lines !== this.multipv) this.send(`setoption name MultiPV value ${(this.multipv = level.lines)}`);
    if (level.skill !== this.skill) this.send(`setoption name Skill Level value ${(this.skill = level.skill)}`);
    const white = fen.split(" ")[1] === "w";
    return new Promise((resolve) => {
      let depth = 0;
      let lines = [];
      this.waiting = (line) => {
        const words = line.split(/\s+/);
        if (words[0] === "info" && words.includes("pv") && !words.includes("lowerbound") && !words.includes("upperbound")) {
          const at = (name) => words[words.indexOf(name) + 1];
          const d = Number(at("depth"));
          if (d !== depth) {
            depth = d;
            lines = [];
          }
          const kind = at("score");
          const value = Number(words[words.indexOf("score") + 2]) * (white ? 1 : -1);
          lines[Number(words.includes("multipv") ? at("multipv") : 1) - 1] = {
            score: { kind, value },
            pv: words.slice(words.indexOf("pv") + 1),
          };
        } else if (words[0] === "bestmove") {
          this.waiting = null;
          resolve({ best: words[1] === "(none)" ? null : words[1], lines: lines.filter(Boolean) });
        }
      };
      this.send(`position fen ${fen}`);
      this.send(`go depth ${level.depth}`);
    });
  }
  quit() {
    this.send("quit");
  }
}

const engine = new Engine();
await engine.start();

/** 1 if White wins, 0 if Black wins, 0.5 for a draw. */
async function play(white, black) {
  const chess = new Chess();
  while (!chess.isGameOver() && chess.history().length < MAX_PLIES) {
    const level = chess.turn() === "w" ? white : black;
    const { best, lines } = await engine.search(chess.fen(), level);
    const uci = pickMove(chess.fen(), level, best, lines);
    chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  }
  if (!chess.isCheckmate()) return 0.5;
  return chess.turn() === "b" ? 1 : 0;
}

console.log(`${games} games per pair, colours alternating. Score is for the higher level.`);
for (let index = 1; index < LEVELS.length; index += 1) {
  const lower = LEVELS[index - 1];
  const higher = LEVELS[index];
  let score = 0;
  let draws = 0;
  for (let game = 0; game < games; game += 1) {
    const higherIsWhite = game % 2 === 0;
    const result = higherIsWhite ? await play(higher, lower) : 1 - (await play(lower, higher));
    score += result;
    if (result === 0.5) draws += 1;
  }
  console.log(`${higher.id} vs ${lower.id}: ${score}/${games} (${draws} draws)`);
}
engine.quit();
