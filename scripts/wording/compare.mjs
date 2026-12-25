// Compare how two models reword the review's notes, on the sample moves in
// samples.json. Run it with:  node scripts/wording/compare.mjs
// Options:  --file=story-samples.json  (moves with no lesson, explained from
// the engine's lines)   --only=sonnet   --limit=5
// It reads ANTHROPIC_API_KEY from .env.local, never prints it, and writes
// scripts/wording/out/compare.md. Each run costs real money (a few cents).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import { checkComment } from "../../src/lib/llm/check.ts";
import { COMMENT_SCHEMA, SYSTEM_PROMPT, notesText, userPrompt } from "../../src/lib/llm/prompt.ts";

try {
  process.loadEnvFile(".env.local");
} catch {
  // No file: the key may already be in the environment.
}
if (!process.env.ANTHROPIC_API_KEY) {
  console.error("ANTHROPIC_API_KEY is not set (put it in .env.local).");
  process.exit(1);
}

// Dollars per million tokens: input, output.
const MODELS = [
  { id: "claude-haiku-5-5", name: "Haiku 5.5", price: [0.1, 0.5] },
  { id: "claude-sonnet-5-6", name: "Sonnet 5.6", price: [2, 10] },
];
const option = (name) =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const limit = Number(option("limit") ?? process.argv[2]) || Infinity;
const file = option("file") ?? "samples.json";
const only = option("only");
if (only) {
  const kept = MODELS.filter((model) => model.name.toLowerCase().includes(only.toLowerCase()));
  MODELS.splice(0, MODELS.length, ...kept);
}
const samples = JSON.parse(readFileSync(`scripts/wording/${file}`, "utf8")).slice(0, limit);
const outFile = `scripts/wording/out/${file === "samples.json" ? "compare" : file.replace(/\.json$/, "")}.md`;
const client = new Anthropic();

async function write(model, notes) {
  const started = Date.now();
  try {
    const response = await client.messages.parse({
      model: model.id,
      max_tokens: 2000,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userPrompt(notes) }],
      output_config: { effort: "low", format: jsonSchemaOutputFormat(COMMENT_SCHEMA) },
    });
    const usage = response.usage;
    const base = { usage, ms: Date.now() - started };
    if (response.stop_reason !== "end_turn" || !response.parsed_output) {
      return { ...base, error: `stopped: ${response.stop_reason}` };
    }
    const comment = response.parsed_output.comment.trim();
    return { ...base, comment, check: checkComment(comment, notesText(notes)) };
  } catch (error) {
    if (error instanceof Anthropic.APIError) return { error: `API error ${error.status}`, ms: Date.now() - started };
    return { error: String(error), ms: Date.now() - started };
  }
}

const totals = MODELS.map(() => ({ input: 0, output: 0, ms: 0, failed: 0, rejected: 0 }));
const sections = [];
for (const [index, notes] of samples.entries()) {
  const results = await Promise.all(MODELS.map((model) => write(model, notes)));
  const lines = [`## ${index + 1}. ${notes.move} · ${notes.verdict} · ${notes.phase}`, ""];
  const current = [...notes.happened, notes.idea, ...(notes.better ?? []), ...(notes.another ?? [])];
  lines.push(`**Now:** ${current.filter(Boolean).join(" ")}`, "");
  // For a move with no lesson, show the facts the model was given.
  if (notes.played) lines.push("```", notesText(notes).split("\n").slice(3).join("\n"), "```", "");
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
        ? ` _(rejected: not in the notes: ${result.check.invented.join(", ")})_`
        : ` _(rejected: ${result.check.words} words)_`;
    }
    lines.push(`**${MODELS[at].name}:** ${result.comment}${flag}`, "");
  });
  sections.push(lines.join("\n"));
  console.log(`${index + 1}/${samples.length} ${notes.move}`);
}

const summary = ["| Model | Failed | Rejected by the check | Input tokens | Output tokens | Cost | Cost per move | Average time |", "|---|---|---|---|---|---|---|---|"];
MODELS.forEach((model, at) => {
  const total = totals[at];
  const cost = (total.input * model.price[0] + total.output * model.price[1]) / 1e6;
  summary.push(
    `| ${model.name} | ${total.failed} | ${total.rejected} | ${total.input} | ${total.output} | $${cost.toFixed(4)} | $${(cost / samples.length).toFixed(5)} | ${(total.ms / samples.length / 1000).toFixed(1)} s |`,
  );
});
mkdirSync("scripts/wording/out", { recursive: true });
writeFileSync(
  outFile,
  [`# Wording comparison: ${samples.length} moves`, "", ...summary, "", ...sections].join("\n"),
);
console.log(summary.join("\n"));
