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
    // Playing a game against the engine.
    vsComputer: {
      title: "Play the computer",
      intro: "Pick your side and a level. When the game is over you can review it move by move.",
      color: "You play",
      colors: { white: "White", black: "Black", random: "Random" },
      level: "Level (about this Elo)",
      levelNote:
        "The numbers are rough: they are on a chess-engine rating scale, not Chess.com or Lichess ratings, and the ones below 1300 are our own estimate.",
      levels: {
        "400": { name: "400", note: "Just learned the moves. Leaves pieces hanging." },
        "700": { name: "700", note: "Knows the basics, still overlooks a lot." },
        "1000": { name: "1000", note: "Plays sensible moves, with regular slips." },
        "1300": { name: "1300", note: "Sees simple threats, misses deeper ones." },
        "1500": { name: "1500", note: "Punishes loose pieces and simple tactics." },
        "1800": { name: "1800", note: "A solid club player." },
        "2100": { name: "2100", note: "Rarely gives anything away." },
        "2400": { name: "2400", note: "Master strength." },
        max: { name: "Maximum", note: "The engine at full strength." },
      },
      start: "Start game",
      yourMove: "Your move.",
      thinking: "The computer is thinking…",
      viewing: "Looking at an earlier position.",
      backToGame: "Back to the game",
      resign: "Resign",
      takeBack: "Take back",
      hint: "Hint",
      hintMove: "Show the move",
      hintThinking: "Looking…",
      hintNone: "No hint for this position.",
      newGame: "New game",
      review: "Review this game",
      you: "You",
      computer: "Computer",
      eventName: "Game against the computer",
      resigned: "You resigned.",
      won: "You won.",
      lost: "The computer won.",
      drawn: "The game is a draw.",
      terminations: { white: "White resigned", black: "Black resigned" },
      back: "Back to Play",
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
    // The end-of-game summary for one side.
    recap: {
      heading: "Game summary",
      clean: "No inaccuracies, mistakes or blunders. A clean game.",
      where: "Where the weak moves came",
      key: "Costliest moves",
      lessons: "Lessons from this game",
      noLessons: "The weak moves here have no simple lesson. Open each one to see the engine's line.",
      once: "Once:",
      times: "{count} times:",
      unexplainedOne: "{count} more weak move has no simple lesson.",
      unexplained: "{count} more weak moves have no simple lesson.",
      next: "For your next game",
      ask: "Before each move, ask yourself:",
    },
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
      next: "Next move of the line",
      guideLabel: "Following the engine's line",
      guideEnd: "End of the engine's line.",
      hint: "Drag a piece to try a different move.",
    },
  },
  // Explanations on the review screen. {curly} words are filled in by code.
  explain: {
    phases: { opening: "Opening", middlegame: "Middlegame", endgame: "Endgame" },
    sides: { white: "White", black: "Black" },
    pieces: { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" },
    plurals: { p: "pawns", n: "knights", b: "bishops", r: "rooks", q: "queens", k: "kings" },
    plain: {
      button: "Explain in plain words",
      loading: "Writing…",
      heading: "In plain words",
      note: "Written by AI from the engine's analysis.",
      original: "Show the original notes",
      limit: "You have used today's AI explanations. They come back tomorrow.",
      failed: "Could not write it this time. The notes above are still correct.",
      // For a weak move our rules cannot explain: the AI gives the reason.
      whyButton: "Explain why",
      whyHeading: "Why",
      whyNote: "AI's reading of the position and the engine's lines. It can be wrong.",
      guest: "Sign in to have mistakes explained in plain words.",
    },
    headings: {
      happened: "What happened",
      idea: "The idea",
      better: "Better",
      alternative: "Another idea",
      ask: "Ask yourself next time",
    },
    facts: {
      mate: "Checkmate.",
      check: "Gives check.",
      capture: "Captures the {captured} on {square}.",
      recapture: "Takes back on {square}.",
      escapes: "Moves the {piece} out of danger.",
      defends: "Defends the {piece} on {square}, which could have been taken.",
      threatens: "Now threatens to win the {piece} on {square}.",
      tradeSame: "Attacks the {piece} on {square} and offers to trade {plural}.",
      tradeOther: "Attacks the {piece} on {square} and offers to trade the {with} for it.",
      attacksDefended: "Attacks the {piece} on {square}, which is defended.",
      intermezzo: "An in-between move: the capture on {square} can wait.",
      luft: "Gives the king an escape square.",
      outOfCheck: { moves: "Moves the king out of check.", blocks: "Blocks the check." },
      sacrifice: "A sacrifice: the {piece} can be taken here.",
      mateThreat: "Threatens checkmate on the next move.",
      kingCentre: "Brings the king towards the centre.",
      rookBehind: "Puts the rook behind the passed pawn.",
      cutOff: "Cuts their king off along the {line}.",
      passedPush: "Pushes the passed pawn.",
      passedMade: "Makes a passed pawn: no enemy pawn can stop it.",
      opposition: "Takes the opposition: their king has to give way.",
      mateShapes: {
        "lure-defender":
          "A sacrifice that pulls away the {piece} that was stopping the mate: checkmate follows.",
        "pawn-cover-sac": "Gives up the {piece} for a pawn next to the king: checkmate follows.",
        "back-rank": "Leads to checkmate on the back rank.",
      },
      openFile: "Puts the rook on the open {file}-file.",
      seventh: "Puts the rook on the seventh rank.",
      outpost: "Puts the knight on a strong square: no pawn can chase it away.",
      castles: "Castles: the king is safer and the rook comes into play.",
      develops: "Brings the {piece} into the game.",
      centre: "Puts a pawn in the centre.",
      opens: "Opens a line for the {piece}.",
      quiet: "A quiet move.",
    },
    problems: {
      "moved-undefended": "The {piece} on {square} can simply be taken: nothing defends it.",
      "moved-cheaper": "The {piece} on {square} can be taken by a less valuable piece.",
      unguarded: "This move stops defending the {piece} on {square}, so it can be taken.",
      exposed: "After this move the {piece} on {square} can be taken.",
      "missed-threat":
        "The {piece} on {square} was already under attack, and this move does nothing about it.",
      "count-attackers":
        "The capture on {square} loses material: {attackers} attacking it, {defenders} defending it.",
      "bad-trade": "This gives up a {gave} for a {got}.",
      "missed-capture": "The {piece} on {square} could have been won.",
      "missed-mate": "There was a checkmate in {moves}.",
      "allowed-mate": "This allows checkmate in {moves}.",
      pinnedMissed:
        "The {piece} on {square} could have been won: the {guard} that seems to guard it is pinned.",
      pinnedAllowed:
        "After this move the {piece} on {square} can be taken: the {guard} that seems to guard it is pinned.",
      intermezzo: "Taking back at once was not necessary: {san} first was stronger.",
      "answer-threat":
        "The {piece} on {square} was under attack. This answers by {played}; {best} was the better way.",
      temptation: "This looks active, but {san} is a strong answer.",
      "king-before-pawn":
        "The pawn goes ahead of its king. The king has to lead the way, and the engine moves it first.",
      "key-squares":
        "The king could reach {square}, a key square: with the king there, the pawn cannot be stopped.",
      opposition:
        "The engine's king move takes the opposition, so their king has to give way. This move does not.",
      squareLeft: "The king steps out of the square of the pawn on {square} and can no longer catch it.",
      squareUnused: "Their king is outside the square of the pawn on {square}: the pawn could simply run.",
      rookPawnAttacker:
        "Only a rook pawn is left now, and the corner in front of it is the easiest place to hold a draw.",
      rookPawnDefender:
        "Against a rook pawn the king belongs in the corner where it promotes; the engine's move heads there.",
      passedPush: "The passed pawn on {square} could have advanced safely.",
      passedBlock:
        "The engine puts a piece in front of the passed pawn on {square}: a passed pawn has to be stopped.",
      "wrong-bishop":
        "The bishop does not control the corner where the rook pawn promotes: their king sits there and cannot be driven out.",
      "opposite-bishops":
        "This trade leaves bishops of opposite colours, the ending that is hardest to win even with extra pawns.",
      "rook-behind-passer":
        "The rook belongs behind the passed pawn on {square}: there it gains room as the pawn advances.",
      "cut-off-king":
        "The engine's rook cuts their king off along the {line}, away from the pawn on {square}. This move lets the king come closer.",
      "active-rook":
        "The rook goes passive to guard a pawn. In rook endings an active rook is worth more than a pawn.",
      "passive-king":
        "In the endgame the king is a fighting piece: the engine brings it out, and here it stays at home.",
      "stalemate-aware":
        "This is stalemate: their king is not in check but has no legal move, so a won game ends in a draw.",
      insufficientAllowed:
        "This lets the last pawn go, and the pieces that are left cannot give checkmate: the win is gone.",
      insufficientMissed:
        "Taking their last pawn would have left them without enough pieces to give checkmate.",
      liquidation:
        "This trade changes the result for certain: the ending was {before} and is now {after}.",
      "draw-resource": "This position could still be held: {san} draws, and now it is lost.",
      "basic-mates":
        "This still wins, but checkmate is now about {slower} moves further away than it had to be.",
      "king-shield-pawn":
        "This pawn was part of the wall in front of the king, and a pawn cannot go back.",
      "king-in-center":
        "Their king is still in the middle, and the engine's move opens the centre against it.",
      "pawn-grab":
        "The queen goes off to take a pawn on the wing while {home} knights and bishops are still at home.",
      doubled: "This leaves doubled pawns on the {where}-file.",
      isolated: "This leaves the pawn on {where} isolated: no pawn of its own can protect it.",
      avoided:
        "This side is well ahead in material, and the engine trades pieces here: each trade makes the lead count for more.",
      offered:
        "This side is behind in material, and this trades pieces: each trade makes the defence harder.",
      "seventh-rank":
        "The engine's move puts a rook on the seventh rank, where it attacks pawns and shuts in the king.",
      "open-file": "The {file}-file is open, and the engine's move puts a rook on it.",
      outpost:
        "The engine's move puts the knight on {square}, a strong square: no pawn can chase it away.",
      "lost-castling": "After this move the king can no longer castle.",
      "late-castling":
        "The king is still in the middle with a centre file open, and castling was possible.",
      "early-queen": "The queen comes out while {home} knights and bishops are still at home.",
      "same-piece-twice":
        "The {piece} moves a second time while {home} knights and bishops have not moved yet.",
      "opening-development":
        "This side has {mine} knights and bishops out, the opponent has {theirs}, and this move does not bring out another.",
      "opening-center": "This side has no pawn in the centre, and this move does nothing about it.",
    },
    // Verb phrases, used as "Forks ...", "This allows Nc2+: it forks ..."
    // and "It forks ...".
    tactics: {
      fork: "forks {targets} with the {by}",
      pin: "pins the {pinned} on {square} to the {behind}",
      skewer: "skewers the {front} and the {behind} behind it",
      discovered: "uncovers an attack by the {by} on the {target} on {square}",
      discoveredCheck: "uncovers a check by the {by}",
      trapped: "attacks the {piece} on {square}, which has no safe square",
      attackPinned: "attacks the {piece} on {square}, which is pinned and cannot move away",
      removeDefender: "takes the {defender} that was guarding the {target} on {square}",
      overloaded:
        "takes the {first} on {firstSquare}: the {defender} cannot guard both it and the {second} on {square}",
      allowed: "This allows {san}: it {phrase}.",
      missed: "This misses {name}.",
      better: "It {phrase}.",
      names: {
        fork: "a fork",
        pin: "a pin",
        skewer: "a skewer",
        "discovered-attack": "a discovered attack",
        "trapped-piece": "the chance to trap a piece",
        "attack-pinned": "the chance to attack a pinned piece",
        "remove-defender": "the chance to take a defender first",
        overloaded: "a defender with two jobs",
      },
    },
    // Checkmates with a name. "allowed": the player walked into it.
    mates: {
      "back-rank": {
        allowed:
          "This allows checkmate in {moves} on the back rank: the king has no square to escape to.",
        missed:
          "There was a checkmate in {moves} on the back rank: their king had no square to escape to.",
      },
      luft: "This allows checkmate in {moves} on the back rank, and one pawn move would have given the king an escape square.",
      "left-back-rank":
        "The {piece} leaves the back rank, and that allows checkmate in {moves} there.",
      "lure-defender": {
        allowed:
          "This allows checkmate in {moves}: a sacrifice pulls away the {piece} that was stopping it.",
        missed:
          "There was a checkmate in {moves}: a sacrifice pulls away the {piece} that was stopping it.",
      },
      "pawn-cover-sac": {
        allowed:
          "This allows checkmate in {moves}, starting with a {piece} given up for a pawn next to the king.",
        missed:
          "There was a checkmate in {moves}, starting by giving up the {piece} for a pawn next to the king.",
      },
    },
    // The four ways to answer an attack, as "-ing" phrases.
    ways: {
      run: "moving it away",
      defend: "defending it",
      capture: "taking the attacker",
      block: "blocking the attack",
    },
    consequence: {
      lost: "After {line}, {side} has lost {lost}.",
      traded: "After {line}, {side} has given up {lost} for {won}.",
      lostWords: "{side} has lost {lost}. The moves: {line}.",
      tradedWords: "{side} has given up {lost} for {won}. The moves: {line}.",
      stillFine: "The position is still so good that the engine does not count it as a mistake.",
    },
    better: {
      move: "{san} was better.",
      alternative: "The engine's first choice was {san}.",
      mate: "It leads to checkmate in {moves}.",
      capture: "It takes the {piece} on {square}.",
      wins: "It wins {won}.",
      keeps: "It keeps the material level.",
      line: "Engine line: {line}",
      show: "Show this line on the board",
    },
    // Moves said in plain words, for players who do not read notation yet.
    style: { label: "Show moves as", notation: "Notation", words: "Words" },
    words: {
      to: "{piece} to {square}",
      from: "{piece} from {from} to {square}",
      takes: "{piece} takes {captured} on {square}",
      takesFrom: "{piece} on {from} takes {captured} on {square}",
      castleKing: "castles kingside",
      castleQueen: "castles queenside",
      promotes: ", promoting to a {piece}",
      check: ", check",
      mate: ", checkmate",
      turn: "{number} {side}: {move}",
    },
    // The engine's judgement in words. Sent to the language model, not shown.
    reason: {
      judgement: "before the move, {before}; after it, {after}",
      judge: {
        equal: "about equal",
        slight: "slightly better for {side}",
        clear: "clearly better for {side}",
        winning: "winning for {side}",
        mate: "a forced checkmate for {side}",
        drawn: "a draw",
        won: "a win for {side}",
      },
    },
    results: { win: "a win", draw: "a draw", loss: "a loss" },
    verdict: "The endgame tablebase is certain: this position was {before} and is now {after}.",
    noReason: "The engine prefers another move here, but there is no simple reason to point at yet.",
    lessons: {
      "hanging-piece": {
        principle: "Before you move, check that every one of your pieces still has a defender.",
        question: "Which of my pieces does this move leave on its own?",
      },
      "missed-threat": {
        principle: "Before choosing your own move, ask what the opponent's last move threatens.",
        question: "What did their last move want to do?",
      },
      "count-attackers": {
        principle: "Count the attackers and the defenders of a square before you capture on it.",
        question: "Who has more pieces aimed at this square?",
      },
      "bad-trade": {
        principle: "Think in piece values: a capture is only good if you get more than you give.",
        question: "What do I give up, and what do I get for it?",
      },
      "missed-capture": {
        principle: "A piece that can be taken for nothing is the first thing to look for.",
        question: "Does the opponent have a piece I can win right now?",
      },
      "missed-mate": {
        principle: "Look at every check first: one of them may be checkmate.",
        question: "Which checks do I have?",
      },
      "allowed-mate": {
        principle: "Check your own king before you do anything else.",
        question: "After this move, is my king still safe?",
      },
      "lost-castling": {
        principle: "Keep the right to castle until you use it.",
        question: "Does this move stop me from castling?",
      },
      "late-castling": {
        principle: "Get the king to safety before the centre opens.",
        question: "Is my king safe yet?",
      },
      "early-queen": {
        principle: "Bring out the knights and bishops first: an early queen becomes a target.",
        question: "Can the queen be chased away from there?",
      },
      "same-piece-twice": {
        principle: "In the opening, do not move a piece twice while others are still at home.",
        question: "Which of my pieces has not moved yet?",
      },
      "opening-development": {
        principle: "Each opening move should bring a new piece into the game.",
        question: "Which of my pieces is still not out?",
      },
      "opening-center": {
        principle: "Start by taking or controlling the centre.",
        question: "Does this move help me in the centre?",
      },
      fork: {
        principle: "A move that attacks two things at once wins one of them: only one can be saved.",
        question: "Can one move hit two things at once, for me or for them?",
      },
      pin: {
        principle:
          "Two pieces on one line invite a pin: the front one cannot move without losing the one behind.",
        question: "Which pieces are standing on the same line?",
      },
      skewer: {
        principle:
          "A valuable piece in front of another on one line can be attacked through: it steps aside and the one behind falls.",
        question: "What stands behind this piece on the same line?",
      },
      "discovered-attack": {
        principle:
          "A piece standing in front of your rook, bishop or queen is a loaded gun: when it moves, the one behind attacks.",
        question: "Which of my pieces is waiting behind another one?",
      },
      "attack-pinned": {
        principle: "A pinned piece cannot run: bring another attacker against it.",
        question: "Can I add an attacker to the pinned piece?",
      },
      "pinned-defender": {
        principle: "A pinned piece defends nothing.",
        question: "Can the piece guarding this really move?",
      },
      "remove-defender": {
        principle: "Every defender has a job: find it and make it leave.",
        question: "Who guards that piece, and can I get rid of it?",
      },
      overloaded: {
        principle: "One piece cannot do two jobs at once.",
        question: "How many things is this piece guarding?",
      },
      intermezzo: {
        principle: "You do not have to take back at once: a check or a bigger threat can come first.",
        question: "Is there a stronger move before I take back?",
      },
      "answer-threat": {
        principle:
          "There are four ways to answer an attack: move away, defend, take the attacker, or block. Look at all four.",
        question: "Did I look at all four ways?",
      },
      temptation: {
        principle: "Do not trust the first move that looks good: try the opponent's strongest reply.",
        question: "What is their strongest answer?",
      },
      "king-before-pawn": {
        principle: "The king goes first and the pawn follows.",
        question: "Is my king in front of the pawn yet?",
      },
      "key-squares": {
        principle: "When the king reaches a key square of its pawn, the pawn promotes.",
        question: "Which square does my king need to reach?",
      },
      opposition: {
        principle: "When the kings face each other, the side that does not have to move has the advantage.",
        question: "After this move, who has to give way?",
      },
      "pawn-square": {
        principle: "No need to count moves: see whether the king is inside the square of the pawn.",
        question: "Can their king catch this pawn?",
      },
      "rook-pawn-draw": {
        principle: "A rook pawn is the easiest pawn to draw against: the defender runs to its corner.",
        question: "With only a rook pawn left, can this still be won?",
      },
      "passed-pawn": {
        principle: "A passed pawn must be pushed, and the enemy's passed pawn must be blocked.",
        question: "Which passed pawn on the board is the most dangerous?",
      },
      "wrong-bishop": {
        principle: "With a rook pawn, the bishop must control the corner where the pawn promotes.",
        question: "Does my bishop control the promotion square?",
      },
      "opposite-bishops": {
        principle: "Bishops of opposite colours never meet: the defender blockades on the squares the other bishop cannot touch.",
        question: "Which pieces are left if I make this trade?",
      },
      "rook-behind-passer": {
        principle: "Rooks belong behind passed pawns, your own and the enemy's.",
        question: "Is my rook behind the passed pawn?",
      },
      "cut-off-king": {
        principle: "A rook can wall the enemy king off from the pawn along a file or a rank.",
        question: "Can my rook keep their king away?",
      },
      "active-rook": {
        principle: "In rook endings, activity comes first: an active rook is worth more than a pawn.",
        question: "Is my rook attacking, or only guarding?",
      },
      "passive-king": {
        principle: "In the endgame the king is a fighting piece and belongs in the middle of the board.",
        question: "Is my king only watching?",
      },
      "stalemate-aware": {
        principle: "When their king is almost out of squares, check that it still has a move.",
        question: "After this move, do they still have a legal move?",
      },
      "insufficient-material": {
        principle: "Know which pieces can give checkmate; the defender aims for the ones that cannot.",
        question: "If the last pawn goes, can this still be won?",
      },
      liquidation: {
        principle: "Before trading down into an endgame, know whether that endgame is won or drawn.",
        question: "After everything is traded, who wins what is left?",
      },
      "draw-resource": {
        principle: "A bad position can still hold a draw: perpetual check, stalemate or a fortress.",
        question: "Do I have a way to draw here?",
      },
      "basic-mates": {
        principle: "Checkmate happens at the edge: make the king's box smaller and bring your own king to help.",
        question: "Did their king's area get smaller after this move?",
      },
      "back-rank": {
        principle: "A king with no escape square can be mated on its back rank.",
        question: "Does the king have an escape square, and who guards the back rank?",
      },
      luft: {
        principle: "Making an escape square for the king at the right moment is worth a move.",
        question: "Should I give my king an escape square now?",
      },
      "left-back-rank": {
        principle: "Check your own king before a rook or queen leaves home to capture or attack.",
        question: "What is this piece guarding at home?",
      },
      "lure-defender": {
        principle: "Find the piece that stops the mate and pull it away.",
        question: "Is only one piece stopping the mate?",
      },
      "pawn-cover-sac": {
        principle: "Look at every check, also the ones that give up a piece on the pawns around the king.",
        question: "Have I looked at all the checks, sacrifices included?",
      },
      "king-shield-pawn": {
        principle: "The pawns in front of the king are its wall: once pushed they never come back.",
        question: "Does this pawn move open a way to my king?",
      },
      "king-in-center": {
        principle: "When their king is still in the middle, open the centre files.",
        question: "Their king has not castled: which file can I open?",
      },
      "pawn-grab": {
        principle: "Do not send the queen after a far-away pawn before your pieces are out.",
        question: "How many moves does this pawn cost me?",
      },
      "pawn-structure": {
        principle: "A pawn move is for ever: a broken pawn structure cannot be repaired.",
        question: "Which weakness does this pawn move leave behind?",
      },
      "trade-when-ahead": {
        principle: "Ahead in material: trade pieces. Behind: keep the pieces and trade pawns.",
        question: "Am I ahead or behind, and who does this trade help?",
      },
      "seventh-rank": {
        principle: "A rook on the seventh rank is what an open file is for.",
        question: "Can my rook get to the seventh rank?",
      },
      "open-file": {
        principle: "Take the open file first, and only open a file you can hold.",
        question: "Which file is open, and whose rook is on it?",
      },
      outpost: {
        principle: "A square no enemy pawn can attack is a home for a knight.",
        question: "Is there a square their pawns can never chase me from?",
      },
      "trapped-piece": {
        principle:
          "A piece with few squares to go to is a target, and a piece that goes deep needs a way back.",
        question: "Which squares can this piece still run to?",
      },
    },
  },
  gameView: {
    title: "Game",
    notFound: "This game was not found in this browser or in your account.",
    unreadable: "This game could not be read.",
    // Help the player used in a game against the computer.
    hints: "Hints: {count}",
    takeBacks: "Take-backs: {count}",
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
