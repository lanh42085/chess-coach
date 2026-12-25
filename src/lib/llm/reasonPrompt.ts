// The second way of asking the language model: for a weak move that none of
// our rules explains, it sees the position and the engine's lines and says
// WHY the move is worse. The engine stays the judge of which move is better;
// the model only supplies the human reason. Imports nothing, so the script
// in scripts/wording can load it directly.

export interface ReasonInput {
  /** With its number, as in "3... Bg4". */
  move: string;
  side: "White" | "Black";
  verdict: string;
  phase: string;
  /** The position before the move, as FEN. */
  fen: string;
  /** The same position as lists of pieces, one line per side. */
  pieces: string[];
  /** What our own rules noticed about the move (may be empty). */
  noticed: string[];
  /** The engine's choice, e.g. "exd4". */
  best: string;
  /** "before the move, about equal; after it, slightly better for White" */
  judgement: string;
  /** The move played and the engine's best answer to it, in notation. */
  playedLine: string;
  /** The engine's preferred line, in notation. */
  bestLine: string;
}

export const REASON_SYSTEM = `You are the coach in a chess coaching app. A player is stepping through their game. On this move the engine (Stockfish) found a better one, and the app's simple rules could not say why. Explain why the move played is worse than the engine's choice, so the player learns something they can use in their next game.

What you are given: the position before the move (FEN and a list of where every piece stands), the move played, the engine's verdict and judgement, the line the engine expects after the move played, and the line it expects after its own choice.

The engine is the judge and you are the explainer:
- Never disagree with the engine's verdict, and never recommend a move other than the engine's choice.
- The reason must show up in the engine's lines: what the played move allows, gives up, or fails to do, compared with the engine's choice. Point at the move in the line that proves it.
- Name the idea in plain words (the pin does not hold, the king stays in the middle, a piece is left without a defender, development falls behind, a pawn is given for nothing, the trade helps the other side) rather than only listing moves.
- Work it out carefully before you answer. Check every piece and square you mention against the piece list: you are much more likely to be wrong about where a piece stands than the engine is. Mention only moves that appear in the two lines.
- If, after looking, the lines show no concrete reason, say that the difference is small and positional and give the engine's judgement. An honest "small difference" is far better than an invented reason.

How it should read:
- A calm, plain-spoken coach talking to a club player. Refer to the player who moved as White or Black.
- Two to four sentences, at most 80 words. Start with the reason, not with a description of the move. End with a short takeaway for next time when there is a real one.
- Plain text: no lists, no headings, no bold. No exclamation marks. Do not start with the verdict word or with "This move".`;

export function reasonText(input: ReasonInput): string {
  const parts = [
    `Move played: ${input.move} (${input.side})`,
    `Engine verdict: ${input.verdict}`,
    `Phase: ${input.phase}`,
    `Position before the move (FEN): ${input.fen}`,
    `Pieces:\n${input.pieces.map((line) => `- ${line}`).join("\n")}`,
  ];
  if (input.noticed.length) {
    parts.push(`What the app's rules noticed:\n${input.noticed.map((line) => `- ${line}`).join("\n")}`);
  }
  parts.push(
    `Engine's choice: ${input.best}`,
    `Engine's judgement with best play: ${input.judgement}`,
    `Line the engine expects after the move played: ${input.playedLine}`,
    `Line the engine expects after its own choice: ${input.bestLine}`,
  );
  return parts.join("\n");
}

export function reasonPrompt(input: ReasonInput): string {
  return `${reasonText(input)}\n\nExplain why the move played is worse.`;
}
