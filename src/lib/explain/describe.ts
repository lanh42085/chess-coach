// Turns the facts found by ./explainMove.ts into sentences. No chess is
// decided here: this file only chooses words. (Later an LLM may rephrase
// these sentences; it will be given the same facts and nothing more.)
import type { Color } from "@/lib/chess/game";
import { strings } from "@/lib/strings";
import type { PieceType } from "./board";
import type { Fact, LessonTag, MoveExplanation, Outcome, Problem } from "./explainMove";
import type { Shape } from "./defenders";
import { showLine, showMove, type MoveStyle } from "./words";

const s = strings.explain;

export interface ExplanationText {
  /** Part 1: what the move did, and what went wrong. */
  happened: string[];
  /** Part 2: the rule to take to the next game. */
  principle: string | null;
  /** Part 3: the better move and what it achieves. */
  better: string[];
  /** True when the played move was fine and `better` is only another option. */
  alternative: boolean;
  /** Part 4: the question to ask before a similar move. */
  question: string | null;
  tag: LessonTag | null;
}

/** "Captures the {captured} on {square}." + values -> a finished sentence. */
function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));
}

/** ["n", "p", "p"] -> "a knight and two pawns" */
export function listPieces(pieces: readonly PieceType[]): string {
  const counts = new Map<PieceType, number>();
  for (const piece of pieces) counts.set(piece, (counts.get(piece) ?? 0) + 1);
  const words = ["a", "two", "three", "four", "five", "six", "seven", "eight"];
  const parts = [...counts].map(([piece, count]) =>
    count === 1 ? `a ${s.pieces[piece]}` : `${words[count - 1] ?? count} ${s.plurals[piece]}`,
  );
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** 0 -> "no", 1 -> "one", ... for counting pieces in a sentence. */
function countWord(count: number): string {
  return ["no", "one", "two", "three", "four"][count] ?? String(count);
}

/** ["k", "r"] -> "the king and the rook"; two of a kind -> "both rooks" */
function theList(pieces: readonly PieceType[]): string {
  if (pieces.length === 2 && pieces[0] === pieces[1]) return `both ${s.plurals[pieces[0]]}`;
  const parts = pieces.map((piece) => `the ${s.pieces[piece]}`);
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** What a tactic does, as a verb phrase: "forks the king and the rook with the knight". */
function tacticPhrase(tactic: Shape): string {
  const t = s.tactics;
  switch (tactic.kind) {
    case "fork":
      return fill(t.fork, {
        targets: theList(tactic.targets.map((target) => target.piece)),
        by: s.pieces[tactic.by],
      });
    case "pin":
      return fill(t.pin, {
        pinned: s.pieces[tactic.pinned.piece],
        square: tactic.pinned.square,
        behind: s.pieces[tactic.behind.piece],
      });
    case "skewer":
      return fill(t.skewer, {
        front: s.pieces[tactic.front.piece],
        behind: s.pieces[tactic.behind.piece],
      });
    case "discovered":
      return tactic.target.piece === "k"
        ? fill(t.discoveredCheck, { by: s.pieces[tactic.by] })
        : fill(t.discovered, {
            by: s.pieces[tactic.by],
            target: s.pieces[tactic.target.piece],
            square: tactic.target.square,
          });
    case "remove-defender":
      return fill(t.removeDefender, {
        defender: s.pieces[tactic.defender.piece],
        target: s.pieces[tactic.target.piece],
        square: tactic.target.square,
      });
    case "overloaded":
      return fill(t.overloaded, {
        first: s.pieces[tactic.first.piece],
        firstSquare: tactic.first.square,
        defender: s.pieces[tactic.defender.piece],
        second: s.pieces[tactic.second.piece],
        square: tactic.second.square,
      });
    case "trapped":
      return fill(tactic.pinned ? t.attackPinned : t.trapped, {
        piece: s.pieces[tactic.piece.piece],
        square: tactic.piece.square,
      });
  }
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function factText(fact: Fact): string {
  switch (fact.kind) {
    case "mate":
      return s.facts.mate;
    case "check":
      return s.facts.check;
    case "capture":
      return fact.recapture
        ? fill(s.facts.recapture, { square: fact.square })
        : fill(s.facts.capture, { captured: s.pieces[fact.captured], square: fact.square });
    case "escapes":
      return fill(s.facts.escapes, { piece: s.pieces[fact.piece] });
    case "defends":
      return fill(s.facts.defends, { piece: s.pieces[fact.piece], square: fact.square });
    case "threatens":
      return fill(s.facts.threatens, { piece: s.pieces[fact.piece], square: fact.square });
    case "attacks": {
      const values = {
        piece: s.pieces[fact.piece],
        square: fact.square,
        with: s.pieces[fact.with],
        plural: s.plurals[fact.piece],
      };
      if (!fact.trade) return fill(s.facts.attacksDefended, values);
      return fill(fact.piece === fact.with ? s.facts.tradeSame : s.facts.tradeOther, values);
    }
    case "tactic":
      return `${capital(tacticPhrase(fact.tactic))}.`;
    case "intermezzo":
      return fill(s.facts.intermezzo, { square: fact.square });
    case "luft":
      return s.facts.luft;
    case "rook-behind":
      return s.facts.rookBehind;
    case "cut-off":
      return fill(s.facts.cutOff, { line: fact.line });
    case "king-centre":
      return s.facts.kingCentre;
    case "passed-push":
      return s.facts.passedPush;
    case "passed-made":
      return s.facts.passedMade;
    case "opposition":
      return s.facts.opposition;
    case "out-of-check":
      return s.facts.outOfCheck[fact.how];
    case "sacrifice":
      return fill(s.facts.sacrifice, { piece: s.pieces[fact.piece] });
    case "mate-threat":
      return s.facts.mateThreat;
    case "mate-shape":
      return fill(s.facts.mateShapes[fact.shape.kind], {
        piece: "piece" in fact.shape ? s.pieces[fact.shape.piece] : "",
      });
    case "open-file":
      return fill(s.facts.openFile, { file: fact.file });
    case "seventh":
      return s.facts.seventh;
    case "outpost":
      return s.facts.outpost;
    case "castles":
      return s.facts.castles;
    case "develops":
      return fill(s.facts.develops, { piece: s.pieces[fact.piece] });
    case "centre":
      return s.facts.centre;
    case "opens":
      return fill(s.facts.opens, { piece: s.pieces[fact.piece] });
  }
}

function problemText(problem: Problem, style: MoveStyle): string {
  switch (problem.tag) {
    case "hanging-piece":
      return fill(s.problems[problem.how], {
        piece: s.pieces[problem.piece],
        square: problem.square,
      });
    case "missed-threat":
    case "missed-capture":
      return fill(s.problems[problem.tag], {
        piece: s.pieces[problem.piece],
        square: problem.square,
      });
    case "count-attackers":
    case "bad-trade":
      return fill(s.problems[problem.tag], {
        gave: s.pieces[problem.gave],
        got: s.pieces[problem.got],
        square: problem.square,
        attackers: problem.attackers,
        defenders: problem.defenders,
      });
    case "missed-mate":
    case "allowed-mate":
      return fill(s.problems[problem.tag], { moves: problem.moves });
    case "back-rank":
    case "lure-defender":
    case "pawn-cover-sac":
      return fill(s.mates[problem.tag][problem.side], {
        moves: problem.moves,
        piece: problem.piece ? s.pieces[problem.piece] : "",
      });
    case "luft":
    case "left-back-rank":
      return fill(s.mates[problem.tag], {
        moves: problem.moves,
        piece: problem.piece ? s.pieces[problem.piece] : "",
      });
    case "king-shield-pawn":
    case "king-in-center":
    case "seventh-rank":
      return s.problems[problem.tag];
    case "pawn-grab":
      return fill(s.problems[problem.tag], { home: countWord(problem.home) });
    case "pawn-structure":
      return fill(s.problems[problem.how], { where: problem.where });
    case "trade-when-ahead":
      return s.problems[problem.how];
    case "open-file":
      return fill(s.problems[problem.tag], { file: problem.file });
    case "outpost":
      return fill(s.problems[problem.tag], { square: problem.square });
    case "fork":
    case "pin":
    case "skewer":
    case "discovered-attack":
    case "trapped-piece":
    case "attack-pinned":
    case "remove-defender":
    case "overloaded":
      return problem.side === "missed"
        ? fill(s.tactics.missed, { name: s.tactics.names[problem.tag] })
        : fill(s.tactics.allowed, {
            san: showMove(problem.fen, problem.san, style),
            phrase: tacticPhrase(problem.tactic),
          });
    case "pinned-defender":
      return fill(s.problems[problem.side === "missed" ? "pinnedMissed" : "pinnedAllowed"], {
        piece: s.pieces[problem.piece],
        square: problem.square,
        guard: s.pieces[problem.guard],
      });
    case "intermezzo":
    case "temptation":
    case "draw-resource":
      return fill(s.problems[problem.tag], { san: showMove(problem.fen, problem.san, style) });
    case "stalemate-aware":
    case "king-before-pawn":
    case "opposition":
    case "wrong-bishop":
    case "opposite-bishops":
    case "active-rook":
    case "passive-king":
      return s.problems[problem.tag];
    case "rook-behind-passer":
      return fill(s.problems[problem.tag], { square: problem.square });
    case "cut-off-king":
      return fill(s.problems[problem.tag], { line: problem.line, square: problem.square });
    case "key-squares":
      return fill(s.problems[problem.tag], { square: problem.square });
    case "pawn-square":
      return fill(s.problems[problem.side === "left" ? "squareLeft" : "squareUnused"], {
        square: problem.square,
      });
    case "rook-pawn-draw":
      return s.problems[problem.side === "attacker" ? "rookPawnAttacker" : "rookPawnDefender"];
    case "passed-pawn":
      return fill(s.problems[problem.side === "push" ? "passedPush" : "passedBlock"], {
        square: problem.square,
      });
    case "insufficient-material":
      return s.problems[problem.side === "allowed" ? "insufficientAllowed" : "insufficientMissed"];
    case "liquidation":
      return fill(s.problems[problem.tag], {
        before: s.results[problem.before],
        after: s.results[problem.after],
      });
    case "basic-mates":
      return fill(s.problems[problem.tag], { slower: problem.slower });
    case "answer-threat":
      return fill(s.problems[problem.tag], {
        piece: s.pieces[problem.piece],
        square: problem.square,
        played: s.ways[problem.played],
        best: s.ways[problem.best],
      });
    case "lost-castling":
    case "late-castling":
    case "opening-center":
      return s.problems[problem.tag];
    case "early-queen":
      return fill(s.problems[problem.tag], { home: countWord(problem.home) });
    case "same-piece-twice":
      return fill(s.problems[problem.tag], {
        piece: s.pieces[problem.piece],
        home: countWord(problem.home),
      });
    case "opening-development":
      return fill(s.problems[problem.tag], {
        mine: countWord(problem.mine),
        theirs: countWord(problem.theirs),
      });
  }
}

/** The line up to its last capture, so the text shows where the material went. */
function lineText(fen: string, sans: readonly string[], style: MoveStyle): string {
  let end = 0;
  sans.forEach((san, index) => {
    if (san.includes("x")) end = index + 1;
  });
  return showLine(fen, sans.slice(0, Math.max(end, Math.min(sans.length, 2))), style);
}

function consequenceText(
  fen: string,
  outcome: Outcome,
  mover: Color,
  style: MoveStyle,
): string | null {
  if (outcome.lost.length === 0) return null;
  const values = {
    line: lineText(fen, outcome.sans, style),
    side: s.sides[mover],
    lost: listPieces(outcome.lost),
    won: listPieces(outcome.won),
  };
  // Spoken moves are long, so they go after the result instead of before it.
  const c = s.consequence;
  if (style === "words") return fill(outcome.won.length > 0 ? c.tradedWords : c.lostWords, values);
  return fill(outcome.won.length > 0 ? c.traded : c.lost, values);
}

/** Problems whose sentence already tells how the result changed. */
const RESULT_TAGS = new Set<string>([
  "stalemate-aware",
  "insufficient-material",
  "liquidation",
  "draw-resource",
]);

/** The four parts shown on the review screen for one move. */
export function describeMove(
  fenBefore: string,
  explanation: MoveExplanation,
  style: MoveStyle = "notation",
): ExplanationText {
  const { facts, problem, verdict, consequence, better, mover } = explanation;

  const happened = facts.map(factText);
  // "A quiet move" before a certain verdict would only be in the way.
  const certain = verdict !== null || problem?.tag === "stalemate-aware";
  if (happened.length === 0 && !certain) happened.push(s.facts.quiet);
  if (problem) happened.push(problemText(problem, style));
  // The tablebase's verdict, unless the problem's own sentence already gave it.
  const saysResult = problem !== null && RESULT_TAGS.has(problem.tag);
  if (verdict && !saysResult) {
    happened.push(
      fill(s.verdict, { before: s.results[verdict.before], after: s.results[verdict.after] }),
    );
  }
  const cost = consequence ? consequenceText(fenBefore, consequence, mover, style) : null;
  if (cost) happened.push(explanation.weak ? cost : `${cost} ${s.consequence.stillFine}`);

  const betterText: string[] = [];
  if (better) {
    // A good move that was not the engine's first choice is not a mistake.
    betterText.push(
      explanation.weak
        ? fill(s.better.move, { san: showMove(fenBefore, better.san, style, true) })
        : fill(s.better.alternative, { san: showMove(fenBefore, better.san, style) }),
    );
    if (better.mateIn !== null) {
      betterText.push(fill(s.better.mate, { moves: better.mateIn }));
    } else {
      if (better.capture) {
        betterText.push(
          fill(s.better.capture, {
            piece: s.pieces[better.capture.piece],
            square: better.capture.square,
          }),
        );
      }
      if (better.tactic) {
        betterText.push(fill(s.tactics.better, { phrase: tacticPhrase(better.tactic) }));
      }
      // Do not repeat "wins a bishop" right after "takes the bishop".
      const onlyTheCapture =
        better.capture !== null &&
        better.outcome.won.length === 1 &&
        better.outcome.won[0] === better.capture.piece;
      if (better.backed && better.outcome.net > 0 && better.outcome.won.length > 0 && !onlyTheCapture) {
        betterText.push(fill(s.better.wins, { won: listPieces(better.outcome.won) }));
      } else if (consequence && better.outcome.net === 0) {
        betterText.push(s.better.keeps);
      }
    }
    if (better.line.length > 1) {
      betterText.push(fill(s.better.line, { line: showLine(fenBefore, better.line, style) }));
    }
  }
  // A weak move with nothing concrete found: say so instead of guessing.
  if (explanation.weak && !problem && !cost && !verdict) happened.push(s.noReason);

  const lesson = problem ? s.lessons[problem.tag] : null;
  return {
    happened,
    principle: lesson?.principle ?? null,
    better: betterText,
    alternative: !explanation.weak,
    question: lesson?.question ?? null,
    tag: problem?.tag ?? null,
  };
}
