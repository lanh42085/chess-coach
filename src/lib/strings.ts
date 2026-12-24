// All user-facing text lives here, so adding another language later
// means translating one file instead of hunting through components.
export const strings = {
  appName: "Chess Coach",
  tagline: "Your personal chess coach",
  comingSoon: "Coming soon",
  home: {
    play: {
      title: "Play chess",
      description: "Play a game against a person or the computer.",
      points: ["Play a person", "Play the computer, from easy to strong"],
    },
    coachHeading: "Chess coach",
    coachIntro: "You learn here.",
    beginner: {
      title: "I'm new to chess",
      description: "Learn the rules and your first ideas, step by step.",
    },
    experienced: {
      title: "I already play",
      description: "Review your games and find out why your mistakes happen.",
      points: ["Review your games", "Exercises made from your mistakes"],
    },
  },
  play: {
    title: "Play chess",
    intro: "Choose how you want to play.",
    person: {
      title: "Play a person",
      description: "Get matched with another player online.",
    },
    computer: {
      title: "Play the computer",
      description: "Pick a level, from beginner to strong, then review the game.",
    },
    freeBoard: {
      title: "Free board",
      description: "Move both sides yourself to try out ideas.",
    },
  },
  coach: {
    title: "Chess coach",
    intro: "Find out why your mistakes happen, then train on them.",
    review: {
      title: "Review your games",
      description: "Pick a game you played here, or import one from Chess.com, Lichess or PGN.",
    },
    exercises: {
      title: "Exercises",
      description: "Puzzles built from the mistakes in your own games.",
    },
  },
  learn: {
    title: "Learn chess",
    placeholder: "The beginner path is coming soon.",
  },
  importGames: {
    title: "Review your games",
    intro: "Bring in a game from your account, or paste one.",
    versus: "vs",
    sources: { chesscom: "Chess.com", lichess: "Lichess" },
    account: {
      heading: "From your account",
      site: "Site",
      username: "Username",
      submit: "Get recent games",
      loading: "Loading…",
    },
    paste: {
      heading: "Paste a game",
      label: "PGN",
      placeholder: "1. e4 e5 2. Nf3 Nc6 …",
      submit: "Open game",
    },
    outcome: { won: "Won", lost: "Lost", draw: "Draw" },
    errors: {
      "bad-request":
        "That does not look like a username. Use letters, digits, - and _ only.",
      "not-found": "No player with that username was found.",
      "rate-limited": "Too many requests right now. Please wait a minute and try again.",
      unavailable: "Could not reach the site. Please try again shortly.",
      empty: "No recent standard chess games were found for this account.",
    },
    pgnErrors: {
      empty: "Paste a game first.",
      invalid: "This PGN could not be read. Check for typos or an illegal move.",
      variant: "Only standard chess is supported, not variants.",
      "no-moves": "This PGN has no moves.",
    },
  },
  savedGames: {
    heading: "Your games",
    guestHint: "These games are only in this browser.",
    signInLink: "Sign in to keep them on every device",
  },
  auth: {
    signIn: "Sign in",
    signUp: "Create account",
    signOut: "Sign out",
    signInTitle: "Sign in",
    signUpTitle: "Create your account",
    signUpIntro: "Save your games and open them on any device.",
    name: "Name",
    email: "Email",
    password: "Password",
    passwordHint: "At least 8 characters.",
    working: "One moment…",
    noAccount: "New here?",
    haveAccount: "Already have an account?",
    genericError: "That did not work. Check your details and try again.",
  },
  analysis: {
    analyzing: "Analyzing",
    done: "Analysis complete",
    thinking: "Thinking…",
    engineLines: "Engine lines",
    depth: "depth",
    graphLabel: "Evaluation over the game. Click to jump to a move.",
    bestWas: "Best was",
    classes: {
      best: "Best move",
      good: "Good move",
      inaccuracy: "Inaccuracy",
      mistake: "Mistake",
      blunder: "Blunder",
    },
    summary: { heading: "Move quality", white: "White", black: "Black" },
    // Shown at the last move. "white"/"black" is the side that lost.
    gameEnd: {
      heading: "Game over",
      result: { "1-0": "White wins.", "0-1": "Black wins.", "1/2-1/2": "Draw." },
      checkmate: "Checkmate.",
      resignation: { white: "White resigned.", black: "Black resigned." },
      time: { white: "White ran out of time.", black: "Black ran out of time." },
      timeDraw: "Time ran out, but the other side could not checkmate.",
      abandoned: { white: "White left the game.", black: "Black left the game." },
      agreement: "The players agreed to a draw.",
    },
    variation: {
      label: "Trying your own line",
      back: "Back to the game",
      hint: "Drag a piece to try a different move.",
    },
  },
  gameView: {
    title: "Game",
    notFound: "This game was not found in this browser or in your account.",
    unreadable: "This game could not be read.",
    backToImport: "Import another game",
    original: {
      chesscom: "View on Chess.com",
      lichess: "View on Lichess",
      pgn: "",
    },
  },
  board: {
    title: "Board",
    noMoves: "No moves yet. Drag a piece to start.",
    keyboardHint: "Tip: use the ← and → keys to step through the game.",
    review: { button: "Review this game", eventName: "Free board" },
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
