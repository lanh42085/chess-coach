// Copies the Stockfish engine (lite, single-threaded WebAssembly build) from
// node_modules into public/engine, where the browser can download it.
// Runs automatically after "npm install". The files are not kept in git.
import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const from = path.join(root, "node_modules", "stockfish", "bin");
const to = path.join(root, "public", "engine");

await mkdir(to, { recursive: true });
for (const name of ["stockfish-19-lite-single.js", "stockfish-19-lite-single.wasm"]) {
  await copyFile(path.join(from, name), path.join(to, name));
}
// The engine is GPL-3.0; ship its licence text next to it.
await copyFile(path.join(root, "node_modules", "stockfish", "Copying.txt"), path.join(to, "LICENSE.txt"));
console.log("Stockfish engine copied to public/engine");
