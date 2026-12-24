// Says a move in plain words ("bishop takes queen on d8") for players who
// do not read chess notation ("Bxd8") yet. The player picks one of the two.
import { Chess, type Move } from "chess.js";
import { formatLine } from "@/lib/analysis/lines";
import { strings } from "@/lib/strings";

const s = strings.explain;
const w = s.words;

/** How moves are written in the explanations. */
export type MoveStyle = "notation" | "words";

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

function wordsFor(chess: Chess, move: Move): string {
  // chess.js marks castling with the flags "k" (kingside) and "q" (queenside).
  let text: string;
  if (move.flags.includes("k")) text = w.castleKing;
  else if (move.flags.includes("q")) text = w.castleQueen;
  else {
    // Two knights that can reach the same square: say which one moved.
    chess.undo();
    const twins = chess
      .moves({ verbose: true })
      .filter((other) => other.piece === move.piece && other.to === move.to && other.from !== move.from);
    chess.move(move.san);
    const unclear = move.piece !== "p" && twins.length > 0;
    const values = {
      piece: s.pieces[move.piece],
      from: move.from,
      square: move.to,
      captured: move.captured ? s.pieces[move.captured] : "",
    };
    if (move.captured) text = fill(unclear ? w.takesFrom : w.takes, values);
    else text = fill(unclear ? w.from : w.to, values);
    if (move.promotion) text += fill(w.promotes, { piece: s.pieces[move.promotion] });
  }
  if (move.san.endsWith("#")) text += w.mate;
  else if (move.san.endsWith("+")) text += w.check;
  return text;
}

/** "Bxd8" played from `fen` -> "bishop takes queen on d8". */
export function moveWords(fen: string, san: string): string {
  const chess = new Chess(fen);
  try {
    return wordsFor(chess, chess.move(san));
  } catch {
    return san; // not a move of this position: show it as it came
  }
}

/** A line of moves -> "4… Black: pawn to h6; 5. White: bishop takes queen on d8". */
export function lineWords(fen: string, sans: readonly string[]): string {
  const chess = new Chess(fen);
  const parts: string[] = [];
  for (const san of sans) {
    try {
      const white = chess.turn() === "w";
      // Every move keeps its number: "5." for White, "5…" for Black.
      const number = `${chess.moveNumber()}${white ? "." : "…"}`;
      const side = white ? s.sides.white : s.sides.black;
      parts.push(fill(w.turn, { number, side, move: wordsFor(chess, chess.move(san)) }));
    } catch {
      break;
    }
  }
  return parts.join("; ");
}

/** One move in the chosen style. `capital` starts a sentence with it. */
export function showMove(fen: string, san: string, style: MoveStyle, capital = false): string {
  if (style === "notation") return san;
  const text = moveWords(fen, san);
  return capital ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

/** A line of moves in the chosen style. */
export function showLine(fen: string, sans: readonly string[], style: MoveStyle): string {
  return style === "notation" ? formatLine(fen, sans) : lineWords(fen, sans);
}
