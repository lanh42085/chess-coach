// Let levels play each other, to check their order and to estimate the Elo
// of our own (sub-1320) levels from games against the engine's 1320 level.
// Run from the project folder:
//   node scripts/levels/match.mjs                      neighbours, 10 games each
//   node scripts/levels/match.mjs --pairs=1000:1300 --games=30
//   node scripts/levels/match.mjs --pairs=1000:1300 --set=1000:5,3,0.04,70
// --set tries other numbers (depth,lines,random,margin) for one of our own
// levels without editing the file. Uses the app's engine file and move picker.
import { spawn } from "node:child_process";
import { Chess } from "chess.js";
import { LEVELS, pickMove } from "../../src/lib/play/levels.ts";

const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const games = Number(option("games")) || 10;
const MAX_PLIES = 240;
// --movetime=100 makes the engine's levels think for less, to measure faster.
const movetime = Number(option("movetime")) || null;

const levels = new Map(LEVELS.map((level) => [level.id, { ...level }]));
for (const change of (option("set") ?? "").split(";").filter(Boolean)) {
  const [id, numbers] = change.split(":");
  const [depth, lines, random, margin] = numbers.split(",").map(Number);
  Object.assign(levels.get(id), { depth, lines, random, margin });
}
if (movetime) for (const level of levels.values()) if (level.movetime) level.movetime = movetime;
const pairs = option("pairs")
  ? option("pairs").split(",").map((pair) => pair.split(":"))
  : LEVELS.slice(1).map((level, index) => [LEVELS[index].id, level.id]);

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
    this.elo = null;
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
    if (level.engineElo !== this.elo) {
      this.elo = level.engineElo;
      this.send(`setoption name UCI_LimitStrength value ${this.elo !== null}`);
      if (this.elo !== null) this.send(`setoption name UCI_Elo value ${this.elo}`);
    }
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
      this.send(level.movetime ? `go movetime ${level.movetime}` : `go depth ${level.depth}`);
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

console.log(`${games} games per pair, colours alternating. Score is for the second level of each pair.`);
for (const [lowerId, higherId] of pairs) {
  const lower = levels.get(lowerId);
  const higher = levels.get(higherId);
  let score = 0;
  let draws = 0;
  for (let game = 0; game < games; game += 1) {
    const result = game % 2 === 0 ? await play(higher, lower) : 1 - (await play(lower, higher));
    score += result;
    if (result === 0.5) draws += 1;
  }
  // The Elo gap a score stands for; a clean sweep only gives a lower bound.
  const share = Math.min(Math.max(score / games, 0.5 / games), 1 - 0.5 / games);
  const gap = Math.round(-400 * Math.log10(1 / share - 1));
  const bound = score === games ? "at least " : score === 0 ? "at most " : "";
  console.log(`${higherId} vs ${lowerId}: ${score}/${games} (${draws} draws) -> gap ${bound}${gap} Elo`);
}
engine.quit();
