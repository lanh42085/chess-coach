# Chess Coach

A personal chess coach in the browser. Play or import a game, get a review
that explains *why* a move was a mistake, and practise exercises built from
your own weaknesses.

**Live:** https://chess-coach-alpha-three.vercel.app

**Status:** early development. You can import a game at `/import` (paste PGN, or fetch from chess.com / Lichess). Opening it runs Stockfish in your browser: every move is graded, and you can try other moves on the board. Each move gets a short explanation (what happened, the idea behind it, the better move, a question to ask next time); so far it recognises the basic mistakes such as hanging pieces, ignored threats and missed mates.

## Roadmap (phase 1)

- [x] M1 — Project skeleton, deployable
- [x] M2 — Legal-move chessboard, move list, step back and forward
- [x] M3 — Import games: paste PGN, or fetch from chess.com / Lichess
- [x] M3b — Accounts (Neon Auth) and saved games in Postgres
- [x] M4 — Stockfish evaluation, evaluation graph, move classification
- [x] M5 — Written explanations for every move (M5a basic habits, M5b opening, M5c-1 basic tactics, M5c-2 defenders and threats, M5c-3 king safety, M5c-4 strategy, M5d-1 endgame tablebase, M5d-2 king and pawn endings, M5d-3 rook and bishop endings, M5e-1 plain-words wording of mistakes by a language model, and, for mistakes no rule explains, the reason given by a language model that sees the position and the engine's lines, M5e-2 end-of-game summary of each side's weak moves and lessons)
- [x] M6 — Play against the engine at several levels, then review the game (M6a: play a game at one of six levels, resign, review it; M6b: take-backs, two-step hints, and an unfinished game survives a reload; levels are named by approximate Elo: 400 to 1000 are our own move picker, 1300 to 2400 use Stockfish's UCI_Elo)
- [ ] M7 — Short beginner path

## Tech stack

Next.js (App Router) and TypeScript, chessground, chess.js, Stockfish
(WebAssembly, in a Web Worker), Neon Postgres, deployed on Vercel.

## Run locally

Requires Node.js 20 or newer.

```bash
npm install
npm run dev    # start the site
npm test       # run the unit tests
```

Then open http://localhost:3000.

Importing and viewing games works without any setup. Accounts and saved
games need a [Neon](https://neon.com) project with Auth enabled: copy
`.env.example` to `.env.local`, fill in the values, then create the tables:

```bash
npm run db:migrate
```

The "Explain in plain words" button on a mistake also needs a Claude API key
in `ANTHROPIC_API_KEY`. Each press is a paid API call, so the button is for
signed-in players only and limited per account per day. Where the review's
rules found the reason, the model only rewords it. Where they found none, it
is shown the position and the engine's lines and asked why the move is worse;
the engine stays the judge, and the answer is labelled as possibly wrong.
To compare models on sample moves: `node scripts/wording/compare.mjs`
(paid as well).

Database changes live in `db/migrations` as plain SQL files, applied in name
order.

## License

[GPL-3.0](LICENSE). Exercise positions come from the open Lichess puzzle
database; no text, diagrams or positions from copyrighted books are included.
