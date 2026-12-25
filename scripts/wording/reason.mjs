// Try the "explain why" prompt on the moves in story-samples.json, with two
// models. Run:  node scripts/wording/reason.mjs [--limit=3] [--only=sonnet]
// Reads ANTHROPIC_API_KEY from .env.local, never prints it, and writes
// scripts/wording/out/reason.md. Every run costs real money.
//
// The samples only hold text, so this script finds each move again in its
// game (games.json: PGNs in the order the samples were collected) to get the
// position. The app itself will pass the position directly.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import { Chess } from "chess.js";
import { checkComment } from "../../src/lib/llm/check.ts";
import { COMMENT_SCHEMA } from "../../src/lib/llm/prompt.ts";
import { REASON_SYSTEM, reasonPrompt, reasonText } from "../../src/lib/llm/reasonPrompt.ts";

try {
  process.loadEnvFile(".env.local");
} catch {
  // The key may already be in the environment.
}
if (!process.env.ANTHROPIC_API_KEY) {
  console.error("ANTHROPIC_API_KEY is not set (put it in .env.local).");
  process.exit(1);
}

const MODELS = [
  { id: "claude-sonnet-5-6", name: "Sonnet 5.6", price: [2, 10] },
  { id: "claude-opus-5-6", name: "Opus 5.6", price: [4, 20] },
];
const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const only = option("only");
if (only) MODELS.splice(0, MODELS.length, ...MODELS.filter((m) => m.name.toLowerCase().includes(only)));
const effort = option("effort") ?? "medium";

const NAMES = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
function pieces(chess) {
  return ["w", "b"].map((color) => {
    const found = chess.board().flat().filter((sq) => sq && sq.color === color);
    const list = ["k", "q", "r", "b", "n", "p"]
      .map((type) => {
        const squares = found.filter((sq) => sq.type === type).map((sq) => sq.square).sort();
        return squares.length ? `${NAMES[type]}${squares.length > 1 ? "s" : ""} ${squares.join(", ")}` : "";
      })
      .filter(Boolean);
    return `${color === "w" ? "White" : "Black"}: ${list.join("; ")}`;
  });
}

// "4... Nd7: Black's knight goes..." -> "4... Nd7"; the last entry is the count.
const lineOf = (steps) => steps.slice(0, -1).map((step) => step.split(":")[0]).join(" ");

const games = JSON.parse(readFileSync("scripts/wording/games.json", "utf8"));
const samples = JSON.parse(readFileSync("scripts/wording/story-samples.json", "utf8"));
const inputs = [];
let game = 0;
for (const sample of samples) {
  let input = null;
  // Samples are in game order, so look in the current game first, then later ones.
  for (let at = game; at < games.length && !input; at += 1) {
    const full = new Chess();
    full.loadPgn(games[at]);
    const replay = new Chess();
    for (const move of full.history()) {
      const label = `${replay.moveNumber()}${replay.turn() === "w" ? "." : "..."} ${move}`;
      if (label === sample.move) {
        // The same move number can repeat a move text in another game: the
        // engine's line must also be playable here.
        const next = sample.played[1]?.split(":")[0].split(" ").pop();
        const probe = new Chess(replay.fen());
        probe.move(move);
        if (!next || probe.moves().includes(next)) {
          input = {
            move: sample.move,
            side: sample.side,
            verdict: sample.verdict,
            phase: sample.phase,
            fen: replay.fen(),
            pieces: pieces(replay),
            noticed: sample.happened,
            best: sample.better[0].replace(" was better.", ""),
            judgement: sample.judgement.replace("The engine's judgement with best play: ", "").replace(/\.$/, ""),
            playedLine: lineOf(sample.played),
            bestLine: lineOf(sample.preferred),
          };
          game = at;
          break;
        }
      }
      replay.move(move);
    }
  }
  if (!input) throw new Error(`Could not find ${sample.move} in the games`);
  inputs.push(input);
}
const limit = Number(option("limit")) || inputs.length;
const client = new Anthropic();

async function write(model, input) {
  const started = Date.now();
  try {
    const response = await client.messages.parse({
      model: model.id,
      max_tokens: 6000,
      system: REASON_SYSTEM,
      messages: [{ role: "user", content: reasonPrompt(input) }],
      output_config: { effort, format: jsonSchemaOutputFormat(COMMENT_SCHEMA) },
    });
    const base = { usage: response.usage, ms: Date.now() - started };
    if (response.stop_reason !== "end_turn" || !response.parsed_output) {
      return { ...base, error: `stopped: ${response.stop_reason}` };
    }
    const comment = response.parsed_output.comment.trim();
    return { ...base, comment, check: checkComment(comment, reasonText(input)) };
  } catch (error) {
    if (error instanceof Anthropic.APIError) return { error: `API error ${error.status}`, ms: Date.now() - started };
    return { error: String(error), ms: Date.now() - started };
  }
}

const totals = MODELS.map(() => ({ input: 0, output: 0, ms: 0, failed: 0, rejected: 0 }));
const sections = [];
for (const [index, input] of inputs.slice(0, limit).entries()) {
  const results = await Promise.all(MODELS.map((model) => write(model, input)));
  const lines = [`## ${index + 1}. ${input.move} · ${input.verdict} · ${input.phase}`, "", "```", reasonText(input), "```", ""];
  results.forEach((result, at) => {
    const total = totals[at];
    total.ms += result.ms;
    if (result.usage) {
      total.input += result.usage.input_tokens;
      total.output += result.usage.output_tokens;
    }
    if (result.error) {
      total.failed += 1;
      lines.push(`**${MODELS[at].name}:** _(${result.error})_`, "");
      return;
    }
    let flag = "";
    if (!result.check.ok) {
      total.rejected += 1;
      flag = result.check.invented.length
        ? ` _(rejected: not in the input: ${result.check.invented.join(", ")})_`
        : ` _(rejected: ${result.check.words} words)_`;
    }
    lines.push(`**${MODELS[at].name}:** ${result.comment}${flag}`, "");
  });
  sections.push(lines.join("\n"));
  console.log(`${index + 1}/${limit} ${input.move}`);
}
const summary = ["| Model | Failed | Rejected by the check | Input tokens | Output tokens | Cost | Cost per move | Average time |", "|---|---|---|---|---|---|---|---|"];
MODELS.forEach((model, at) => {
  const total = totals[at];
  const cost = (total.input * model.price[0] + total.output * model.price[1]) / 1e6;
  summary.push(`| ${model.name} | ${total.failed} | ${total.rejected} | ${total.input} | ${total.output} | $${cost.toFixed(4)} | $${(cost / limit).toFixed(5)} | ${(total.ms / limit / 1000).toFixed(1)} s |`);
});
mkdirSync("scripts/wording/out", { recursive: true });
writeFileSync("scripts/wording/out/reason.md", [`# Explaining why: ${limit} moves (effort ${effort})`, "", ...summary, "", ...sections].join("\n"));
console.log(summary.join("\n"));
