// All user-facing text lives here, so adding another language later
// means translating one file instead of hunting through components.
export const strings = {
  appName: "Chess Coach",
  tagline: "Your personal chess coach",
  home: {
    question: "Have you played chess before?",
    beginner: {
      title: "I'm new to chess",
      description: "Learn the rules and your first ideas, step by step.",
    },
    experienced: {
      title: "I already play",
      description: "Review your games and find out why your mistakes happen.",
    },
  },
  learn: {
    title: "Learn chess",
    placeholder: "The beginner path is coming soon.",
  },
  importGames: {
    title: "Review your games",
    placeholder: "Game import is coming soon.",
  },
  board: {
    title: "Board",
    noMoves: "No moves yet. Drag a piece to start.",
    keyboardHint: "Tip: use the ← and → keys to step through the game.",
    status: {
      toMove: { white: "White to move", black: "Black to move" },
      checkmate: {
        white: "Checkmate. White wins.",
        black: "Checkmate. Black wins.",
      },
      draw: {
        stalemate: "Draw by stalemate.",
        "insufficient-material": "Draw: not enough pieces to checkmate.",
        "fifty-move-rule": "Draw by the fifty-move rule.",
        "threefold-repetition": "Draw by threefold repetition.",
      },
    },
    controls: {
      first: "Go to start",
      previous: "Previous move",
      next: "Next move",
      last: "Go to end",
      flip: "Flip board",
      newGame: "New game",
    },
    promotion: {
      title: "Promote to",
      pieces: { q: "Queen", r: "Rook", b: "Bishop", n: "Knight" },
    },
  },
  backHome: "Back to start",
  footer: "Open source under GPL-3.0",
} as const;
