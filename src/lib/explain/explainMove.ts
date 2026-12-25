// Finds the chess facts behind one move: what it does, what is wrong with it
// (if the engine says it is weak), and what the better move would achieve.
// Everything here is computed from the board and the engine's lines; the
// wording lives in ./describe.ts.
import { Chess, type Move, type Square } from "chess.js";
import { moveToUci, positionScore } from "@/lib/analysis/classify";
import { lineToSan } from "@/lib/analysis/lines";
import { winningChancesFor } from "@/lib/analysis/winChance";
import type { MoveReport, PositionEval, Score } from "@/lib/analysis/types";
import { turnOf, type Color, type PlayedMove } from "@/lib/chess/game";
import {
  VALUES,
  attacks,
  cancelTrades,
  countAttackers,
  exchangeValue,
  other,
  passTurn,
  piecesOf,
  playLine,
  threatValue,
  type PieceAt,
  type PieceType,
} from "./board";
import {
  backRankThreat,
  isShieldPawn,
  leftBackRank,
  mateShape,
  opensCentre,
  type MateShape,
} from "./kingSafety";
import {
  canStillCastle,
  minorsAtHome,
  openingFacts,
  openingProblem,
  type OpeningFact,
  type OpeningProblem,
} from "./opening";
import type { Tablebase, Wdl } from "@/lib/tablebase";
import {
  basicMatePiece,
  canMate,
  isStalemate,
  movesWasted,
  verdictOf,
  type Verdict,
} from "./endgame";
import {
  endgameFacts,
  pawnEndingProblem,
  type EndgameFact,
  type PawnEndingProblem,
} from "./pawnEndings";
import {
  pieceEndingFacts,
  pieceEndingProblem,
  type PieceEndingFact,
  type PieceEndingProblem,
} from "./pieceEndings";
import type { Phase } from "./phase";
import {
  lineShape,
  pinnedGuard,
  tagOf,
  takesLater,
  threatened,
  wayOf,
  type Shape,
  type ShapeTag,
  type Way,
} from "./defenders";
import {
  isPawnGrab,
  isTrade,
  knightOutpost,
  materialLead,
  rookToOpenFile,
  rookToSeventh,
  structureDamage,
  type Damage,
} from "./strategy";
import { tacticsOf, targetSquares } from "./tactics";

/** The lessons M5a can recognise. Same tags as content/explanation-principles.md. */
export type LessonTag =
  | "wrong-bishop"
  | "opposite-bishops"
  | "rook-behind-passer"
  | "cut-off-king"
  | "active-rook"
  | "king-before-pawn"
  | "key-squares"
  | "opposition"
  | "pawn-square"
  | "rook-pawn-draw"
  | "passed-pawn"
  | "passive-king"
  | "stalemate-aware"
  | "insufficient-material"
  | "liquidation"
  | "draw-resource"
  | "basic-mates"
  | "hanging-piece"
  | "missed-threat"
  | "count-attackers"
  | "bad-trade"
  | "missed-capture"
  | "missed-mate"
  | "allowed-mate"
  | ShapeTag
  | "pinned-defender"
  | "intermezzo"
  | "answer-threat"
  | "temptation"
  | "back-rank"
  | "luft"
  | "left-back-rank"
  | "lure-defender"
  | "pawn-cover-sac"
  | "king-shield-pawn"
  | "king-in-center"
  | "pawn-grab"
  | "pawn-structure"
  | "trade-when-ahead"
  | "open-file"
  | "seventh-rank"
  | "outpost"
  | OpeningProblem["tag"];

/** Something the move does, good or neutral. */
export type Fact =
  | { kind: "capture"; captured: PieceType; square: string; recapture: boolean }
  | { kind: "check" }
  | { kind: "mate" }
  | { kind: "escapes"; piece: PieceType }
  | { kind: "defends"; piece: PieceType; square: string }
  | { kind: "threatens"; piece: PieceType; square: string }
  /** The moved piece now attacks a piece that taking would not win. */
  | { kind: "attacks"; piece: PieceType; square: string; with: PieceType; trade: boolean }
  | { kind: "tactic"; tactic: Shape }
  /** A capture on `square` was possible but something stronger came first. */
  | { kind: "intermezzo"; square: string }
  /** A pawn move that takes away a back-rank mate. */
  | { kind: "luft" }
  /** The answer to a check, when it is not a capture. */
  | { kind: "out-of-check"; how: "moves" | "blocks" }
  /** A sound move that leaves the moved piece to be taken. */
  | { kind: "sacrifice"; piece: PieceType }
  /** If the opponent does nothing, the next move is checkmate. */
  | { kind: "mate-threat" }
  /** The move starts a forced checkmate that has a name. */
  | { kind: "mate-shape"; shape: MateShape }
  | { kind: "open-file"; file: string }
  | { kind: "seventh" }
  | { kind: "outpost"; square: string }
  | EndgameFact
  | PieceEndingFact
  | OpeningFact;

export type Problem =
  | {
      tag: "hanging-piece";
      piece: PieceType;
      square: string;
      /** moved: the piece that just moved; unguarded: it lost its defender; exposed: other */
      how: "moved-undefended" | "moved-cheaper" | "unguarded" | "exposed";
    }
  | { tag: "missed-threat"; piece: PieceType; square: string }
  | {
      tag: "count-attackers" | "bad-trade";
      gave: PieceType;
      got: PieceType;
      square: string;
      attackers: number;
      defenders: number;
    }
  | { tag: "missed-capture"; piece: PieceType; square: string }
  | { tag: "missed-mate" | "allowed-mate"; moves: number }
  /** A checkmate with a name. `piece`: the one that left, was lured or was given up. */
  | {
      tag: "back-rank" | "luft" | "left-back-rank" | "lure-defender" | "pawn-cover-sac";
      side: "allowed" | "missed";
      moves: number;
      piece?: PieceType;
    }
  | { tag: "king-shield-pawn" | "king-in-center" | "seventh-rank" }
  | { tag: "pawn-grab"; home: number }
  | ({ tag: "pawn-structure" } & Damage)
  /** avoided: ahead and did not trade; offered: behind and traded. */
  | { tag: "trade-when-ahead"; how: "avoided" | "offered" }
  | { tag: "open-file"; file: string }
  | { tag: "outpost"; square: string }
  | {
      tag: ShapeTag;
      /** allowed: the opponent's reply does it; missed: the engine's move did. */
      side: "allowed" | "missed";
      tactic: Shape;
      /** The move that makes the tactic, and the position it is played in. */
      san: string;
      fen: string;
    }
  /** A piece looked defended, but its defender is pinned. */
  | { tag: "pinned-defender"; side: "allowed" | "missed"; piece: PieceType; square: string; guard: PieceType }
  /** Took back at once when `san` first was stronger. */
  | { tag: "intermezzo"; san: string; fen: string }
  /** Answered an attack on a piece, but not in the best of the four ways. */
  | { tag: "answer-threat"; piece: PieceType; square: string; played: Way; best: Way }
  /** An active-looking move that `san` refutes. */
  | { tag: "temptation"; san: string; fen: string }
  | PawnEndingProblem
  | PieceEndingProblem
  /** A winning position ended in stalemate. */
  | { tag: "stalemate-aware" }
  /** allowed: the last pawn goes and the win with it; missed: could have taken theirs. */
  | { tag: "insufficient-material"; side: "allowed" | "missed" }
  /** A trade into an ending whose result the tablebase knows is worse. */
  | { tag: "liquidation"; before: Wdl; after: Wdl }
  /** The position could be held with `san`, and now it is lost. */
  | { tag: "draw-resource"; san: string; fen: string }
  /** Queen or rook against a bare king, mated the slow way. */
  | { tag: "basic-mates"; piece: "q" | "r"; slower: number }
  | OpeningProblem;

/** What a line of play does to the material of the side that just moved. */
export interface Outcome {
  sans: string[];
  lost: PieceType[];
  won: PieceType[];
  net: number;
}

export interface MoveExplanation {
  mover: Color;
  /** The engine called the move an inaccuracy, mistake or blunder. */
  weak: boolean;
  facts: Fact[];
  problem: Problem | null;
  /** The certain result the move gave away, when the tablebase knows. */
  verdict: Verdict | null;
  /** Where the played move leads, when it costs material. */
  consequence: Outcome | null;
  better: {
    san: string;
    capture: PieceAt | null;
    check: boolean;
    mateIn: number | null;
    outcome: Outcome;
    /** False when the engine's score does not back up the material count. */
    backed: boolean;
    /** A fork, pin or other shape the better move creates. */
    tactic: Shape | null;
    /** The first moves of the engine's line, in standard notation. */
    line: string[];
  } | null;
}

export interface ExplainInput {
  fenBefore: string;
  move: PlayedMove;
  /** The move played just before this one, if any. */
  previous?: PlayedMove;
  report: MoveReport;
  evalBefore: PositionEval;
  evalAfter: PositionEval;
  /** The moves of the game before this one, oldest first. */
  history?: readonly PlayedMove[];
  /** The phase of the game at this move; opening remarks need it. */
  phase?: Phase;
  /** The tablebase's answer for the position before the move, when it has one. */
  tablebase?: Tablebase | null;
}

/** The rules of king and pawn endings. */
const PAWN_TAGS = new Set<string>([
  "wrong-bishop",
  "opposite-bishops",
  "rook-behind-passer",
  "cut-off-king",
  "active-rook",
  "king-before-pawn",
  "key-squares",
  "opposition",
  "pawn-square",
  "rook-pawn-draw",
  "passed-pawn",
  "passive-king",
]);
/** Checkmates say more than any endgame remark. */
const MATE_TAGS = new Set<string>([
  "allowed-mate",
  "missed-mate",
  "back-rank",
  "luft",
  "left-back-rank",
  "lure-defender",
  "pawn-cover-sac",
]);
/** How many half-moves of the engine's line the reader is shown. */
const SHOWN_PLIES = 5;
const WEAK = new Set(["inaccuracy", "mistake", "blunder"]);
/** Forced mates longer than this are not something to blame a player for. */
const MATE_HORIZON = 3;

function replay(fen: string, uci: string): Move | null {
  try {
    return new Chess(fen).move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4],
    });
  } catch {
    return null;
  }
}

/** Moves until `color` gives mate, or null when the score is not that. */
function mateFor(score: Score | null, color: Color): number | null {
  if (!score || score.kind !== "mate") return null;
  const winner: Color = score.value > 0 ? "white" : "black";
  return winner === color ? Math.abs(score.value) : null;
}

function outcomeOf(fen: string, uciMoves: readonly string[], mover: Color): Outcome {
  const full = playLine(fen, uciMoves);
  // Keep the line only as far as the move that settles the material, so the
  // text shows where a piece was lost and not the quiet moves after it.
  // (A capture that is taken back at once settles nothing, even when the
  // count passes through its final number there.)
  const settled =
    full.netAfter.findIndex(
      (net, index) =>
        net === full.net &&
        (index + 1 >= full.netAfter.length || full.netAfter[index + 1] === net),
    ) + 1;
  const line = settled > 0 ? playLine(fen, uciMoves.slice(0, settled), settled) : full;
  // An engine line can stop in the middle of a trade. If the last capture
  // can be answered by winning material back, the count means nothing.
  const end = new Chess(fen);
  let last: Move | null = null;
  for (const san of line.sans) last = end.move(san);
  if (last?.captured && exchangeValue(end.fen(), last.to) > 0) {
    return { sans: line.sans, lost: [], won: [], net: 0 };
  }
  const { lost, won } = cancelTrades(line.lost[mover], line.lost[other(mover)]);
  return { sans: line.sans, lost, won, net: line.net };
}

function findFacts(input: ExplainInput, played: Move, mover: Color): Fact[] {
  const { fenBefore, move, previous } = input;
  const facts: Fact[] = [];
  const opponent = other(mover);

  if (played.san.endsWith("#")) facts.push({ kind: "mate" });
  if (played.captured) {
    facts.push({
      kind: "capture",
      captured: played.captured,
      square: move.to,
      recapture: Boolean(previous && previous.to === move.to && previous.san.includes("x")),
    });
  }
  const givesCheck = played.san.endsWith("+");
  if (givesCheck) facts.push({ kind: "check" });
  if (played.san.endsWith("#")) return facts;
  // Answering a check: say how, unless "captures" already said it.
  const wasInCheck = new Chess(fenBefore).isCheck();
  if (wasInCheck && !played.captured) {
    facts.push({ kind: "out-of-check", how: played.piece === "k" ? "moves" : "blocks" });
  }

  // The position before the move without the piece that was just taken:
  // a danger that came only from that piece was not "escaped" or "defended".
  let withoutTaken: string | null = null;
  if (played.captured && !played.flags.includes("e")) {
    const board = new Chess(fenBefore);
    board.remove(move.to as Square);
    withoutTaken = board.fen();
  }

  // The moved piece was in danger and no longer is.
  if (
    played.piece !== "k" &&
    threatValue(fenBefore, move.from, opponent) > 0 &&
    threatValue(move.fen, move.to, opponent) === 0 &&
    !(withoutTaken && threatValue(withoutTaken, move.from, opponent) === 0)
  ) {
    facts.push({ kind: "escapes", piece: played.piece });
  }

  // Another piece of ours was in danger and the moved piece now guards it.
  // After a check the opponent cannot take anything yet, so nothing can be
  // called defended.
  for (const own of piecesOf(move.fen, mover)) {
    if (givesCheck) break;
    if (own.square === move.to) continue;
    if (withoutTaken && threatValue(withoutTaken, own.square, opponent) === 0) continue;
    if (
      threatValue(fenBefore, own.square, opponent) > 0 &&
      threatValue(move.fen, own.square, opponent) === 0 &&
      attacks(move.fen, move.to, own.square, mover)
    ) {
      facts.push({ kind: "defends", piece: own.piece, square: own.square });
    }
  }

  // Enemy pieces we could not win before and can win now. A threat made by
  // a piece that is about to be taken itself is not a threat.
  const movedIsLost = threatValue(move.fen, move.to, opponent) > 0;
  const threats = piecesOf(move.fen, opponent)
    .filter(
      (enemy) =>
        threatValue(move.fen, enemy.square, mover) > 0 &&
        exchangeValue(fenBefore, enemy.square) === 0 &&
        // Getting out of check makes old threats legal again, not new.
        !(wasInCheck && !attacks(move.fen, move.to, enemy.square, mover)) &&
        !(movedIsLost && attacks(move.fen, move.to, enemy.square, mover)),
    )
    .sort((a, b) => VALUES[b.piece] - VALUES[a.piece])
    .slice(0, 2);
  for (const enemy of threats) {
    facts.push({ kind: "threatens", piece: enemy.piece, square: enemy.square });
  }

  // Enemy pieces the moved piece newly attacks without winning them: an
  // equal piece that is defended is an offer to trade.
  const ourTurn = passTurn(move.fen);
  if (ourTurn) {
    const captures = new Chess(ourTurn)
      .moves({ verbose: true })
      .filter((option) => option.from === move.to && option.captured);
    const attacked = piecesOf(move.fen, opponent)
      .filter(
        (enemy) =>
          enemy.piece !== "k" &&
          VALUES[enemy.piece] <= VALUES[played.piece] &&
          captures.some((option) => option.to === enemy.square) &&
          !attacks(fenBefore, move.from, enemy.square, mover) &&
          !threats.some((threat) => threat.square === enemy.square) &&
          exchangeValue(ourTurn, enemy.square) === 0,
      )
      .sort((a, b) => VALUES[b.piece] - VALUES[a.piece])
      .slice(0, 2);
    for (const enemy of attacked) {
      facts.push({
        kind: "attacks",
        piece: enemy.piece,
        square: enemy.square,
        with: played.piece,
        trade: VALUES[enemy.piece] === VALUES[played.piece],
      });
    }
  }
  return facts;
}

function findProblem(input: ExplainInput, played: Move, mover: Color): Problem | null {
  const { fenBefore, move, report, evalBefore, evalAfter } = input;
  const opponent = other(mover);
  const before = positionScore(evalBefore);
  const after = positionScore(evalAfter);

  const allowed = mateFor(after, opponent);
  if (allowed !== null && allowed <= MATE_HORIZON && mateFor(before, opponent) === null) {
    return { tag: "allowed-mate", moves: allowed };
  }
  const missed = mateFor(before, mover);
  if (missed !== null && missed <= MATE_HORIZON && mateFor(after, mover) === null) {
    return { tag: "missed-mate", moves: missed };
  }

  // What does the opponent's best reply take, and is it simply there to take?
  const replyUci = evalAfter.lines[0]?.pv[0];
  const reply = replyUci ? replay(move.fen, replyUci) : null;
  if (reply?.captured && exchangeValue(move.fen, reply.to) > 0) {
    const square = reply.to;
    // Taking back after our capture is only a loss when the whole trade
    // costs more than the capture won.
    const evenTrade =
      square === move.to &&
      played.captured !== undefined &&
      exchangeValue(move.fen, square) <= VALUES[played.captured];
    if (evenTrade) {
      // An even or winning trade: not the reason the move is weak.
    } else if (square === move.to && played.captured) {
      const attackers = countAttackers(fenBefore, square, mover);
      const defenders = countAttackers(fenBefore, square, opponent);
      return {
        tag: attackers <= defenders ? "count-attackers" : "bad-trade",
        gave: played.promotion ?? played.piece,
        got: played.captured,
        square,
        attackers,
        defenders,
      };
    } else if (square === move.to) {
      const guarded = countAttackers(move.fen, square, mover) > 0;
      return {
        tag: "hanging-piece",
        piece: reply.captured,
        square,
        how: guarded ? "moved-cheaper" : "moved-undefended",
      };
    } else if (threatValue(fenBefore, square, opponent) > 0) {
      return { tag: "missed-threat", piece: reply.captured, square };
    } else {
      return {
        tag: "hanging-piece",
        piece: reply.captured,
        square,
        how: attacks(fenBefore, move.from, square, mover) ? "unguarded" : "exposed",
      };
    }
  }

  // The engine's move was a capture that simply wins material.
  const best = report.best ? replay(fenBefore, report.best) : null;
  if (best?.captured && exchangeValue(fenBefore, best.to) > 0) {
    return { tag: "missed-capture", piece: best.captured, square: best.to };
  }
  return null;
}

/**
 * What the opponent really wins by taking the piece on `square`: the value
 * of the exchange there, less the most the mover can take straight back
 * anywhere on the board. A piece guarded by a pin or a counter-blow is not
 * a sacrifice.
 */
function sacrificed(fen: string, square: string, mover: Color): number {
  const price = threatValue(fen, square, other(mover));
  if (price <= 0) return 0;
  const taking = new Chess(fen)
    .moves({ verbose: true })
    .filter((option) => option.to === square && option.captured)
    .sort((a, b) => VALUES[a.piece] - VALUES[b.piece])[0];
  if (!taking) return 0;
  const back = Math.max(
    0,
    ...piecesOf(taking.after, other(mover)).map((enemy) => exchangeValue(taking.after, enemy.square)),
  );
  return price - back;
}

/** Does the engine's score agree that `color` ends about `lead` points up? */
function backsUp(score: Score | null, color: Color, lead: number): boolean {
  if (!score) return false;
  const expected = 2 / (1 + Math.exp(-0.00368208 * Math.min(lead - 0.25, 10) * 100)) - 1;
  return winningChancesFor(score, color) >= expected;
}

/** Everything there is to say about one move, as data. */
export function explainMove(input: ExplainInput): MoveExplanation | null {
  const { fenBefore, move, report, evalBefore, evalAfter } = input;
  const mover = turnOf(fenBefore);
  const playedUci = moveToUci(move);
  const played = replay(fenBefore, playedUci);
  if (!played) return null;

  let facts = findFacts(input, played, mover);
  // A fork or pin says more than "threatens the rook", so it replaces it.
  const tactics = tacticsOf(played).slice(0, 2);
  const aimedAt = new Set(tactics.flatMap((tactic) => targetSquares(tactic)));
  facts = facts.filter(
    (fact) => !((fact.kind === "threatens" || fact.kind === "attacks") && aimedAt.has(fact.square)),
  );
  facts.push(...tactics.map((tactic): Fact => ({ kind: "tactic", tactic })));
  const inOpening = input.phase === "opening";
  const forOpening = openingFacts(fenBefore, move, played, mover);
  // Castling is worth a word in any phase; the rest only in the opening.
  if (!played.san.endsWith("#")) {
    facts.push(...forOpening.filter((fact) => inOpening || fact.kind === "castles"));
  }
  // "Attacks a defended piece" is only worth saying when nothing else is,
  // and an offer to trade is not worth adding to a capture.
  const tookSomething = facts.some((fact) => fact.kind === "capture");
  const minor = (fact: Fact) => fact.kind === "attacks" && (!fact.trade || tookSomething);
  if (facts.some((fact) => !minor(fact))) facts = facts.filter((fact) => !minor(fact));
  // What is certain counts whatever the engine's estimate says: a move that
  // gives away the tablebase result, or stalemates a won game, is weak.
  const verdict = verdictOf(input.tablebase, playedUci);
  const scoreBefore = positionScore(evalBefore);
  const wasWinning =
    input.tablebase?.result === "win" ||
    (scoreBefore !== null && winningChancesFor(scoreBefore, mover) >= 0.5);
  const stalemated = isStalemate(move.fen) && wasWinning;
  // And when the tablebase says the result did not change, the engine's
  // "inaccuracy" is only a longer or shorter road to the same end.
  const sameResult =
    input.tablebase?.result != null &&
    input.tablebase.moves[playedUci]?.result === input.tablebase.result;
  const weak = verdict !== null || stalemated || (WEAK.has(report.class) && !sameResult);

  const bestLine = evalBefore.lines[0]?.pv ?? [];
  // Count only the moves the reader is shown, so "it wins a rook" can be
  // checked against the line on screen.
  const bestOutcome = outcomeOf(fenBefore, bestLine.slice(0, SHOWN_PLIES), mover);
  const playedOutcome = outcomeOf(
    fenBefore,
    [playedUci, ...(evalAfter.lines[0]?.pv ?? [])],
    mover,
  );
  // Only talk about lost material when the played move really did worse.
  // A move the engine accepts can still throw away a lot of material when
  // the game is already decided; that is worth saying too.
  const worse = playedOutcome.net < 0 && playedOutcome.net < bestOutcome.net;
  // A move the engine accepts only "throws material away" when the mover is
  // still clearly winning afterwards; for a best move there was no choice.
  const scoreAfter = positionScore(evalAfter);
  const stillWinning = scoreAfter !== null && winningChancesFor(scoreAfter, mover) >= 0.5;
  const gaveAway = report.class !== "best" && stillWinning && playedOutcome.net <= -2;
  const consequence = worse && (weak || gaveAway) ? playedOutcome : null;

  const best =
    report.best && report.class !== "best" && !played.san.endsWith("#")
      ? replay(fenBefore, report.best)
      : null;
  const replyLine = evalAfter.lines[0]?.pv ?? [];
  const reply = replyLine[0] ? replay(move.fen, replyLine[0]) : null;
  const bestShape: Shape | null = best
    ? (tacticsOf(best)[0] ?? lineShape(fenBefore, bestLine))
    : null;
  const bestWins = bestOutcome.net > 0 && bestOutcome.net > playedOutcome.net;

  // A good move that takes a defender first, or lets a capture wait.
  const mated = played.san.endsWith("#");
  const madeLuft =
    played.piece === "p" && backRankThreat(fenBefore, mover) && !backRankThreat(move.fen, mover);
  if (madeLuft) facts.push({ kind: "luft" });
  // A quiet move after which the next move would be checkmate.
  const freeMove = mated ? null : passTurn(move.fen);
  const matesNext = (fen: string) => new Chess(fen).moves().some((san) => san.endsWith("#"));
  if (freeMove && matesNext(freeMove) && !matesNext(fenBefore)) facts.push({ kind: "mate-threat" });
  // Where a rook or knight belongs, when the move puts it there.
  const playedFile = mated ? null : rookToOpenFile(played);
  const playedPost = mated ? null : knightOutpost(played);
  if (playedFile) facts.push({ kind: "open-file", file: playedFile });
  if (!mated && rookToSeventh(played)) facts.push({ kind: "seventh" });
  if (playedPost) facts.push({ kind: "outpost", square: playedPost });
  // Praise for a good habit would sit oddly in front of a criticism.
  if (!weak) {
    facts.push(...endgameFacts(played, mover, input.phase));
    facts.push(...pieceEndingFacts(played, mover, input.phase));
  }
  const ownShape = !mated && playedOutcome.net > 0 ? lineShape(fenBefore, [playedUci, ...replyLine]) : null;
  if (ownShape && tactics.length === 0) {
    // "Takes the guard of the pawn" already says the pawn is now in danger.
    const prize = ownShape.kind === "overloaded" ? ownShape.second.square : ownShape.target.square;
    facts = facts.filter((fact) => !(fact.kind === "threatens" && fact.square === prize));
    facts.push({ kind: "tactic", tactic: ownShape });
  }
  const ownMate = mated ? null : mateShape(fenBefore, [playedUci, ...replyLine]);
  if (ownMate) facts.push({ kind: "mate-shape", shape: ownMate });
  // A sound move that leaves the moved piece to be taken is a sacrifice.
  // In a lost position, shedding a piece is not a sacrifice.
  const sound =
    !weak && reply !== null && scoreAfter !== null && winningChancesFor(scoreAfter, mover) > -0.2;
  if (sound && !mated && !ownMate && played.piece !== "k") {
    const given = sacrificed(move.fen, move.to, mover) - (played.captured ? VALUES[played.captured] : 0);
    if (given >= (played.piece === "p" ? 1 : 2)) {
      facts = facts.filter((fact) => fact.kind !== "attacks");
      facts.push({ kind: "sacrifice", piece: played.promotion ?? played.piece });
    }
  }
  const taken = input.previous?.san.includes("x") ? input.previous.to : null;
  const couldTakeBack =
    taken !== null &&
    new Chess(fenBefore).moves({ verbose: true }).some((option) => option.to === taken);
  if (!weak && !mated && taken && couldTakeBack && move.to !== taken && takesLater(fenBefore, [playedUci, ...replyLine], taken)) {
    facts.push({ kind: "intermezzo", square: taken });
  }

  // Losing material comes first, then a tactic the engine's line really
  // uses; an opening rule is named only when nothing more concrete explains
  // the weak move.
  let problem: Problem | null = weak ? findProblem(input, played, mover) : null;
  // Give the checkmate its name when it has one.
  if (problem?.tag === "allowed-mate" || problem?.tag === "missed-mate") {
    const side = problem.tag === "allowed-mate" ? "allowed" : "missed";
    const shape =
      side === "allowed" ? mateShape(move.fen, replyLine) : mateShape(fenBefore, bestLine);
    const moves = problem.moves;
    if (shape && shape.kind !== "back-rank") {
      problem = { tag: shape.kind, side, moves, piece: shape.piece };
    } else if (shape && side === "missed") {
      problem = { tag: "back-rank", side, moves };
    } else if (shape && leftBackRank(played)) {
      problem = { tag: "left-back-rank", side, moves, piece: played.piece };
    } else if (shape) {
      problem = { tag: best && isShieldPawn(best) ? "luft" : "back-rank", side, moves };
    }
  }
  // A piece that hangs because its "defender" is pinned is its own lesson.
  if (problem?.tag === "hanging-piece" && reply) {
    const guard = pinnedGuard(reply);
    if (guard) {
      problem = { tag: "pinned-defender", side: "allowed", piece: problem.piece, square: problem.square, guard };
    }
  } else if (problem?.tag === "missed-capture" && best) {
    const guard = pinnedGuard(best);
    if (guard) {
      problem = { tag: "pinned-defender", side: "missed", piece: problem.piece, square: problem.square, guard };
    }
  }
  if (weak && !problem) {
    // The reply's shape counts when the line loses material, or when the
    // engine calls the move a real mistake: then the shape is the reason
    // even if the material only falls later.
    const serious = report.class === "mistake" || report.class === "blunder";
    const allowed: Shape | null = !reply
      ? null
      : worse
        ? (tacticsOf(reply)[0] ?? lineShape(move.fen, replyLine))
        : serious
          ? (tacticsOf(reply)[0] ?? null)
          : null;
    const tookBack = taken !== null && move.to === taken && played.captured !== undefined;
    if (tookBack && best && best.to !== taken && takesLater(fenBefore, bestLine, taken!)) {
      problem = { tag: "intermezzo", san: best.san, fen: fenBefore };
    } else if (reply && allowed) {
      problem = { tag: tagOf(allowed), side: "allowed", tactic: allowed, san: reply.san, fen: move.fen };
    } else if (best && bestShape && bestWins) {
      problem = { tag: tagOf(bestShape), side: "missed", tactic: bestShape, san: best.san, fen: fenBefore };
    }
  }
  // The move did answer an attack, only not in the way the engine would.
  if (weak && !problem && best) {
    const target = threatened(fenBefore, mover);
    const playedWay = target ? wayOf(played, target) : null;
    const bestWay = target ? wayOf(best, target) : null;
    if (target && playedWay && bestWay && playedWay !== bestWay) {
      problem = {
        tag: "answer-threat",
        piece: target.piece,
        square: target.square,
        played: playedWay,
        best: bestWay,
      };
    }
  }
  // In the endgame the king is meant to leave its pawn wall.
  if (weak && !problem && isShieldPawn(played) && !madeLuft && input.phase !== "endgame") {
    problem = { tag: "king-shield-pawn" };
  }
  // The queen runs off after a pawn while the other pieces wait at home.
  const home = minorsAtHome(fenBefore, mover);
  if (weak && !problem && inOpening && isPawnGrab(played) && home >= 2) {
    problem = { tag: "pawn-grab", home };
  }
  if (weak && !problem && input.phase && input.phase !== "endgame") {
    problem = openingProblem({
      fenBefore,
      move,
      played,
      mover,
      history: input.history ?? [],
      inOpening,
    });
  }
  // Their king is stuck in the middle and the engine opens the centre. In
  // the opening every king is still there, so it must have lost castling.
  const stuck = input.phase === "middlegame" || !canStillCastle(fenBefore, other(mover));
  if (weak && !problem && best && input.phase !== "endgame" && stuck && opensCentre(best)) {
    problem = { tag: "king-in-center" };
  }
  // The move made a threat of its own, and the reply shows it was not enough.
  const active = facts.some(
    (fact) => fact.kind === "threatens" || fact.kind === "check" || fact.kind === "tactic",
  );
  if (weak && !problem && worse && reply && active) {
    problem = { tag: "temptation", san: reply.san, fen: move.fen };
  }
  // The rules of king and pawn endings, when the engine's move follows one.
  if (weak && !problem && best) {
    const ending = { played, best, reply, mover, phase: input.phase, verdict };
    const piece = pieceEndingProblem(ending);
    // What a trade leaves on the board matters more than a king left at home.
    const bishops = piece?.tag === "wrong-bishop" || piece?.tag === "opposite-bishops";
    problem = bishops ? piece : (pawnEndingProblem(ending) ?? piece);
  }
  // Strategy comes last: only for a weak move that loses nothing concrete.
  if (weak && !problem && !worse && best) {
    const lead = materialLead(fenBefore, mover);
    const damage = played.piece === "p" ? structureDamage(played) : null;
    const bestFile = rookToOpenFile(best);
    const bestPost = knightOutpost(best);
    if (lead >= 3 && isTrade(best) && !played.captured) {
      problem = { tag: "trade-when-ahead", how: "avoided" };
    } else if (lead <= -3 && isTrade(played) && !best.captured) {
      problem = { tag: "trade-when-ahead", how: "offered" };
    } else if (damage && !structureDamage(best) && (!played.captured || played.captured === "p")) {
      problem = { tag: "pawn-structure", ...damage };
    } else if (rookToSeventh(best) && !rookToSeventh(played)) {
      problem = { tag: "seventh-rank" };
    } else if (bestFile && !playedFile) {
      problem = { tag: "open-file", file: bestFile };
    } else if (bestPost && !playedPost) {
      problem = { tag: "outpost", square: bestPost };
    }
  }

  // Endgame knowledge is certain, so it replaces any guess made above
  // (only a named checkmate says more).
  const guessed = problem;
  const endgameProblem = (): Problem | null => {
    if (stalemated) return { tag: "stalemate-aware" };
    const foe = other(mover);
    if (verdict) {
      const lastPawnGoes =
        verdict.before === "win" &&
        canMate(fenBefore, mover) &&
        (!canMate(move.fen, mover) || (reply?.captured !== undefined && !canMate(reply.after, mover)));
      if (lastPawnGoes) return { tag: "insufficient-material", side: "allowed" };
      if (best?.captured && canMate(fenBefore, foe) && !canMate(best.after, foe)) {
        return { tag: "insufficient-material", side: "missed" };
      }
      if (played.captured && reply?.captured && reply.to === move.to) {
        return { tag: "liquidation", ...verdict };
      }
      if (verdict.before === "draw" && best) {
        return { tag: "draw-resource", san: best.san, fen: fenBefore };
      }
      return null;
    }
    const piece = basicMatePiece(fenBefore, mover);
    const slower = movesWasted(input.tablebase, playedUci);
    if (piece && slower >= 2 && !guessed) return { tag: "basic-mates", piece, slower };
    return null;
  };
  const endgame = endgameProblem();
  // A stalemate is on the board; a missed mate is only what might have been.
  // "It could be held" or "this trade changes the result" says less than
  // the rule that explains why.
  const general = endgame?.tag === "draw-resource" || endgame?.tag === "liquidation";
  const named =
    problem !== null && (MATE_TAGS.has(problem.tag) || (general && PAWN_TAGS.has(problem.tag)));
  if (endgame && (stalemated || !named)) problem = endgame;

  let better: MoveExplanation["better"] = null;
  if (best) {
    better = {
      san: best.san,
      capture: best.captured ? { piece: best.captured, square: best.to } : null,
      check: best.san.endsWith("+"),
      mateIn: mateFor(positionScore(evalBefore), mover),
      outcome: bestOutcome,
      backed: backsUp(positionScore(evalBefore), mover, materialLead(fenBefore, mover) + bestOutcome.net),
      tactic: bestShape,
      line: lineToSan(fenBefore, bestLine, SHOWN_PLIES),
    };
  }
  return { mover, weak, facts, problem, verdict, consequence, better };
}
