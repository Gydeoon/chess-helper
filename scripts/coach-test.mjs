import { Chess } from '../vendor/chess.js';
import { OPENINGS, findOpening, searchOpenings } from '../js/openings.js';
import {
  buildCoach,
  classifyMove,
  classifyReviewMove,
  reviewSacrifice,
  inspectMove,
  winChancePercent,
  explainVariation,
} from '../js/coach.js';

let failures = 0;
const ok = (condition, message) => {
  if (!condition) {
    failures += 1;
    console.error('FAIL', message);
  } else {
    console.log('ok  ', message);
  }
};

// 1. Every opening line must be legal from the initial position.
for (const opening of OPENINGS) {
  const game = new Chess();
  let legal = true;
  for (const san of opening.moves) {
    try {
      const move = game.move(san);
      if (!move) legal = false;
    } catch {
      legal = false;
    }
    if (!legal) break;
  }
  ok(legal, `line is legal: ${opening.name}`);
}

// 2. Longest-prefix detection.
const najdorfSans = ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'];
const najdorf = findOpening(najdorfSans);
ok(najdorf?.id === 'najdorf', `Najdorf detected (got ${najdorf?.id})`);

const dragon = findOpening(['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6']);
ok(dragon?.id === 'dragon', `Dragon detected (got ${dragon?.id})`);

ok(findOpening(['e4', 'e5'])?.id === undefined, 'short 1.e4 e5 is not an opening entry');
ok(findOpening(['d4', 'd5', 'c4'])?.id === 'queens-gambit', 'Queen’s Gambit detected');
ok(searchOpenings('sicilian').length >= 15, 'sicilian search returns a large set');
ok(findOpening(['c4', 'e6', 'd4', 'd5'])?.id === 'qgd', 'QGD recognized after a move-order transposition');
ok(findOpening(['e4'], '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1') === null, 'custom positions do not inherit an unrelated opening');

// 3. Move inspection.
const startFen = new Chess().fen();
const e4 = inspectMove(startFen, 'e2e4');
ok(e4?.san === 'e4', 'inspect e4 san');
ok(e4?.center === true, 'e4 takes a central square');
ok(e4?.development === false, 'e4 is not a piece development');
ok(e4?.mate === false, 'e4 is not mate');

const castlingFen = 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
const castle = inspectMove(castlingFen, 'e1g1');
ok(castle?.castle === true, 'castling detected');

const mateFen = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1';
const mate = inspectMove(mateFen, 'a1a8');
ok(mate?.mate === true, 'mate detected');

// Tactical: a knight fork on a rook and queen.
const forkFen = '4k3/8/2r3q1/8/8/5N2/8/4K3 w - - 0 1';
const fork = inspectMove(forkFen, 'f3e5');
ok(fork?.san === 'Ne5', `fork move san (got ${fork?.san})`);
ok(fork?.fork === true, 'knight fork detected');

// 4. Classification.
const cp = (value) => ({ cp: value, mate: null });
const bestVerdict = classifyMove({
  preEval: cp(20),
  postEval: cp(15),
  mover: 'w',
  playedUci: 'e2e4',
  bestUci: 'e2e4',
});
ok(bestVerdict.key === 'best', 'played best move is classified as best');

const blunder = classifyMove({
  preEval: cp(0),
  postEval: cp(-350),
  mover: 'w',
  playedUci: 'd1h5',
  bestUci: 'g1f3',
});
ok(blunder.key === 'blunder', `-3.5 pawn loss is a blunder (got ${blunder.key})`);
ok(blunder.loss === 350, `blunder loss is 350 (got ${blunder.loss})`);

const blackGood = classifyMove({
  preEval: cp(0),
  postEval: cp(40),
  mover: 'b',
  playedUci: 'e7e5',
  bestUci: 'e7e5',
});
ok(blackGood.key === 'best', 'black best move');
const reviewBest = { preEval: cp(0), postEval: cp(30), mover: 'w', playedUci: 'e2e4', bestUci: 'e2e4' };
ok(classifyReviewMove({ ...reviewBest, isSacrifice: true }).key === 'brilliant', 'verified top-move sacrifice is brilliant');
ok(classifyReviewMove({ ...reviewBest, onlyMove: true }).key === 'great', 'forced top move is great');
ok(classifyReviewMove({ ...reviewBest, bestGap: 70 }).key === 'great', 'clearly separated top move is great');
ok(classifyReviewMove({ ...reviewBest, playedUci: 'd2d4', isBook: true }).key === 'book', 'recognized opening move is book even when it is not the engine top move');
ok(classifyReviewMove({ ...reviewBest, playedUci: 'd2d4', bestUci: 'e2e4', isSacrifice: true }).key !== 'brilliant', 'a non-best sacrifice is never brilliant');
ok(reviewSacrifice('5r1k/6pp/7N/8/2Q5/8/8/6K1 w - - 0 1', 'c4g8', ['f8g8', 'h6f7']), 'queen sacrifice followed by smothered mate is verified');
ok(!reviewSacrifice('3qk3/8/8/8/8/8/8/3QK3 w - - 0 1', 'd1d8', ['e8d8']), 'ordinary queen trade is not a sacrifice');
ok(!reviewSacrifice('5r1k/6pp/7N/8/2Q5/8/8/6K1 w - - 0 1', 'c4g8', ['f8g8']), 'sacrifice without verified continuation is not Brilliant');
for (const [after, expected] of [[-15, 'excellent'], [-40, 'good'], [-80, 'inaccuracy'], [-160, 'mistake'], [-350, 'blunder']]) {
  ok(classifyReviewMove({ preEval: cp(0), postEval: cp(after), mover: 'w', playedUci: 'd2d4', bestUci: 'e2e4' }).key === expected, `review chance loss maps to ${expected}`);
}
ok(classifyMove({ preEval: cp(1500), postEval: cp(1200), mover: 'w' }).key === 'excellent', 'large cp swing in a won position is not automatically a blunder');
ok(classifyMove({ preEval: cp(0), postEval: cp(350), mover: 'b' }).key === 'blunder', 'chance loss is symmetric for Black');
ok(classifyMove({ preEval: { cp: 0, mate: 2 }, postEval: { cp: 0, mate: 8 }, mover: 'w' }).key === 'excellent', 'preserving forced mate is not penalized for distance alone');
ok(classifyMove({ preEval: { cp: 0, mate: 2 }, postEval: cp(1500), mover: 'w' }).missedMate === true, 'losing a proven mate is flagged even when the position remains winning');

// 5. Coach output.
const lines = [
  { multipv: 1, depth: 14, score: { type: 'cp', value: 30 }, pv: ['e2e4', 'e7e5', 'g1f3'] },
  { multipv: 2, depth: 14, score: { type: 'cp', value: 24 }, pv: ['d2d4', 'd7d5', 'c2c4'] },
  { multipv: 3, depth: 14, score: { type: 'cp', value: 18 }, pv: ['g1f3', 'd7d5', 'd2d4'] },
];
const coach = buildCoach({
  fen: startFen,
  lines,
  opening: findOpening([]),
  verdict: null,
  persona: 'hikaru',
  depth: 14,
});
ok(coach.headline.includes('e4'), `coach headline names e4 (got "${coach.headline}")`);
ok(coach.blocks.length >= 3, `coach has several blocks (got ${coach.blocks.length})`);
ok(
  coach.blocks.some((block) => block.title === 'Why e4?'),
  'coach explains why e4'
);
ok(
  coach.blocks.some((block) => block.comparison),
  'coach compares with runner-up'
);
ok(coach.persona.name === 'Coach Hikaru', 'hikaru persona');

const mittens = buildCoach({
  fen: startFen,
  lines,
  opening: findOpening([]),
  verdict: blunder,
  persona: 'mittens',
  depth: 14,
});
ok(mittens.persona.name === 'Mittens', 'mittens persona');
ok(mittens.mood === 'warn', `bad verdict sets warn mood (got ${mittens.mood})`);
ok(
  mittens.blocks.some((block) => block.title.startsWith('Your last move')),
  'verdict block present'
);

const goodCoach = buildCoach({
  fen: startFen,
  lines,
  opening: null,
  verdict: { key: 'good', label: 'Good', icon: '👍', loss: 35 },
  persona: 'hikaru',
  depth: 14,
});
ok(goodCoach.mood === 'good', `good verdict sets good mood (got ${goodCoach.mood})`);

// Opening-aware coach.
const sicilianCoach = buildCoach({
  fen: 'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
  lines: [
    { multipv: 1, depth: 14, score: { type: 'cp', value: 28 }, pv: ['g1f3', 'd7d6', 'd2d4'] },
    { multipv: 2, depth: 14, score: { type: 'cp', value: 22 }, pv: ['b1c3', 'b8c6', 'g2g3'] },
  ],
  opening: findOpening(['e4', 'c5']),
  verdict: null,
  persona: 'hikaru',
  depth: 14,
});
ok(
  sicilianCoach.blocks.some((block) => block.title.includes('Sicilian')),
  'coach shows the Sicilian opening block'
);
ok(
  sicilianCoach.blocks.some((block) => block.title === 'Plan'),
  'coach gives an opening plan'
);

// 6. Win-chance curve sanity.
ok(Math.abs(winChancePercent({ type: 'cp', value: 0 }) - 50) < 0.001, '0 cp = 50%');
ok(winChancePercent({ type: 'cp', value: 100 }) > 55, '+1.00 is above 55%');
ok(winChancePercent({ type: 'mate', value: 2 }) === 100, 'mate = 100%');

// 7. Teaching claims must follow the actual board, including checks.
const kingFork = inspectMove('4k3/8/8/5N2/8/7r/8/4K3 w - - 0 1', 'f5g7');
ok(kingFork?.fork === false, 'a single attack is not labelled a fork');
const checkingFork = inspectMove('4k3/8/8/5N2/8/7r/8/4K3 w - - 0 1', 'f5d6');
ok(checkingFork?.check === true, 'checking move is inspected');
const royalFork = inspectMove('4k3/8/8/5N2/8/7r/8/4K3 w - - 0 1', 'f5h4');
ok(!royalFork?.targets.some((target) => target.type === 'k'), 'king not falsely attacked by a knight');
const realRoyalFork = inspectMove('2r3k1/8/8/5N2/8/8/8/4K3 w - - 0 1', 'f5e7');
ok(realRoyalFork?.check && realRoyalFork.targets.some((target) => target.type === 'k'), 'king included among geometric attack targets during check');
const doubleCheckFork = realRoyalFork;
ok(doubleCheckFork?.fork === true, 'check plus attack on rook detected as fork');
ok(e4.openedLines.includes('f1'), 'e4 opens the f1 bishop diagonal');
ok(e4.controlledCenter.includes('d5'), 'e4 pawn controls d5');
// Compare the optimized attack rays against chess.js's independent attack map.
const exchangeFen = '4k3/8/2p5/3p4/4P3/8/8/4K3 w - - 0 1';
let attacksAgree = true;
for (const fen of [startFen, castlingFen, forkFen, exchangeFen, '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', '4k3/P7/8/8/8/8/8/4K3 w - - 0 1']) {
  const game = new Chess(fen);
  for (const move of game.moves({ verbose: true })) {
    const traits = inspectMove(fen, move.from + move.to + (move.promotion || ''));
    game.move(move);
    const expected = game.board().flat().filter(piece => piece && piece.color !== move.color && game.attackers(piece.square, move.color).includes(move.to)).map(piece => piece.square).sort();
    const actual = traits.targets.map(target => target.square).sort();
    if (JSON.stringify(expected) !== JSON.stringify(actual)) attacksAgree = false;
    game.undo();
  }
}
ok(attacksAgree, 'optimized tactical rays match chess.js for captures, blockers, en passant, castling, and promotions');
const rookActivity = inspectMove('7k/8/8/8/8/8/8/R6K w - - 0 1', 'a1e1');
ok(rookActivity?.fileActivity === 'open', 'rook on genuinely open file');

const variation = explainVariation(startFen, ['e2e4', 'e7e5', 'g1f3']);
ok(variation.steps.map((step) => step.label).join(' ') === '1. e4 1… e5 2. Nf3', 'variation numbers both sides correctly');
ok(variation.steps[2].fen.startsWith('rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/'), 'variation frame stores actual replayed position');
ok(explainVariation(startFen, ['e2e4', 'e7e4', 'g1f3']).steps.length === 1, 'illegal continuation stops before inventing a move');
const exchange = explainVariation(exchangeFen, ['e4d5', 'c6d5']);
ok(exchange.steps[1].note.includes('recaptures'), 'recapture explained as part of whole exchange');
ok(exchange.materialChange === 0, 'exchange counts net material, not only first capture');
const mateLine = explainVariation(mateFen, ['a1a8', 'g8h8']);
ok(mateLine.steps.length === 1 && mateLine.summary.includes('checkmate'), 'mate stops replay and explains terminal position');
ok(coach.variations.length === 3 && coach.question.answer.includes('bishop'), 'lesson includes three lines and a position-specific question');
ok(coach.blocks.some((block) => block.title === 'Read the position first' && block.items.some((item) => item.includes('knight b1'))), 'position scan identifies actual undeveloped pieces');
const endgame = buildCoach({ fen: '7k/8/8/4P3/8/8/8/4K3 w - - 0 1', lines: [{ score: { type: 'cp', value: 100 }, pv: ['e5e6', 'h8g8', 'e1d2'] }] });
ok(endgame.blocks.some((block) => block.items?.some((item) => item.includes('Passed pawn: e5'))), 'endgame lesson identifies actual passed pawn');
const terminal = new Chess(mateFen);
terminal.move('Ra8#');
ok(buildCoach({ fen: terminal.fen() }).headline.includes('Checkmate'), 'terminal coach does not remain stuck calculating');

// 8. Coach the bottom side and compare the main move with three alternatives.
const fourLines = [...lines, { multipv: 4, depth: 14, score: { type: 'cp', value: -30 }, pv: ['b1c3', 'd7d5', 'd2d4'] }];
const fourChoiceCoach = buildCoach({ fen: startFen, lines: fourLines, playerColor: 'w' });
ok(fourChoiceCoach.variations.length === 4, 'four choices: main recommendation plus three alternatives');
ok(fourChoiceCoach.blocks.filter((block) => block.comparison).length === 3, 'each of three alternatives has its own comparison');
ok(fourChoiceCoach.blocks.filter((block) => block.comparison).every((block) => block.items.some((text) => text.includes('prepare for'))), 'each alternative explains opponent response');
ok(fourChoiceCoach.blocks.find((block) => block.comparison).text.includes('close choice'), 'close alternatives are not falsely called mistakes');
const afterE4 = new Chess();
afterE4.move('e4');
const blackLines = [{ multipv: 1, depth: 12, score: { type: 'cp', value: -30 }, pv: ['e7e5', 'g1f3', 'b8c6'] }];
const waiting = buildCoach({ fen: afterE4.fen(), lines: blackLines, playerColor: 'w', review: { fen: startFen, lines: fourLines, playedUci: 'e2e4', san: 'e4' } });
ok(waiting.waiting && waiting.headline.includes('Coaching White') && !waiting.headline.includes('Play e5'), 'opponent turn never recommends an opponent move as yours');
ok(waiting.studyFen === startFen && waiting.variations.every((v) => v.steps[0].color === 'w'), 'waiting variations only review your earlier choices');
ok(waiting.blocks.some((block) => block.title === 'Your last move: e4'), 'waiting coach reviews your move');
const blackCoach = buildCoach({ fen: afterE4.fen(), lines: blackLines, playerColor: 'b' });
ok(!blackCoach.waiting && blackCoach.headline.includes('e5'), 'Black at bottom receives Black recommendations');
const noHistory = buildCoach({ fen: afterE4.fen(), lines: blackLines, playerColor: 'w' });
ok(noHistory.waiting && noHistory.variations.length === 0, 'opponent turn without previous analysis does not expose opponent choices');
const forcedChoice = buildCoach({ fen: '7k/8/6K1/8/8/8/8/R7 b - - 0 1', playerColor: 'b', lines: [{ score: { type: 'cp', value: -600 }, pv: ['h8g8'] }] });
ok(forcedChoice.variations.length === 1 && !forcedChoice.blocks.some((block) => block.comparison), 'single available line does not invent three alternatives');

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL COACH TESTS PASSED');
process.exit(failures ? 1 : 0);
