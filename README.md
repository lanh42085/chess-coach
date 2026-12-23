# Chess Coach

A personal chess coach in the browser. Play or import a game, get a review
that explains *why* a move was a mistake, and practise exercises built from
your own weaknesses.

**Live:** https://chess-coach-alpha-three.vercel.app

**Status:** early development. You can import a game at `/import` (paste PGN, or fetch from chess.com / Lichess) and step through it. Engine review comes next.

## Roadmap (phase 1)

- [x] M1 — Project skeleton, deployable
- [x] M2 — Legal-move chessboard, move list, step back and forward
- [x] M3 — Import games: paste PGN, or fetch from chess.com / Lichess
- [ ] M4 — Stockfish evaluation, evaluation graph, move classification
- [ ] M5 — Key moments with written explanations
- [ ] M6 — Play against an easy engine, then review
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

Environment variables are listed in `.env.example`. None are needed yet.

## License

[GPL-3.0](LICENSE). Exercise positions come from the open Lichess puzzle
database; no text, diagrams or positions from copyrighted books are included.
