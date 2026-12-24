// Engine moves look like "g1f3"; people read "Nf3". chess.js converts.
import { Chess } from "chess.js";

/** Turn the first `max` engine moves from `fen` into standard notation. */
export function lineToSan(fen: string, pv: readonly string[], max = 6): string[] {
  const chess = new Chess(fen);
  const sans: string[] = [];
  for (const uci of pv.slice(0, max)) {
    try {
      const move = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4],
      });
      sans.push(move.san);
    } catch {
      break; // the engine line no longer fits the position: stop here
    }
  }
  return sans;
}

/** "12. Nf3 Nc6 13. Bb5" style text for a line starting at `fen`. */
export function formatLine(fen: string, sans: readonly string[]): string {
  const [, turn, , , , fullmove] = fen.split(" ");
  let number = Number(fullmove) || 1;
  let white = turn === "w";
  const parts: string[] = [];
  sans.forEach((san, index) => {
    if (white) parts.push(`${number}. ${san}`);
    else if (index === 0) parts.push(`${number}… ${san}`);
    else parts.push(san);
    if (!white) number += 1;
    white = !white;
  });
  return parts.join(" ");
}
