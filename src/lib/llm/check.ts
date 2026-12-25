// The model may only repeat chess facts it was given. This check cannot read
// meaning, but it can catch the most harmful invention: a move or a square
// that the notes never mentioned. A comment that fails is thrown away and the
// review keeps its own sentences.

// Moves in notation (Nf3, exd5, Qxb7+, e8=Q, O-O) and bare squares (c4).
const CHESS_WORD =
  /\b(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8](?:=[QRBN])?|[a-h][1-8](?:=[QRBN])?)(?![a-z0-9])/g;

/** Moves and squares named in a text. */
export function chessWords(text: string): string[] {
  return [...new Set(text.match(CHESS_WORD) ?? [])];
}

/** The moves and squares the comment uses that the notes do not contain. */
export function inventedWords(comment: string, notes: string): string[] {
  return chessWords(comment).filter((word) => !notes.includes(word));
}

export const MAX_WORDS = 90;

export interface CommentCheck {
  ok: boolean;
  /** Moves or squares that are not in the notes. */
  invented: string[];
  words: number;
}

export function checkComment(comment: string, notes: string): CommentCheck {
  const invented = inventedWords(comment, notes);
  const words = comment.trim().split(/\s+/).filter(Boolean).length;
  return { ok: invented.length === 0 && words > 0 && words <= MAX_WORDS, invented, words };
}
