// Coach explanation engine.
//
// This is a rules + engine based analyst, not an LLM: it inspects the position,
// the engine's MultiPV lines and a few tactical patterns, then turns them into
// readable coaching notes in the voice of one of the mascots.

import { Chess } from '../vendor/chess.js';
import { winChancePercent } from './evaluation.js';
export { winChancePercent } from './evaluation.js';

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAME = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};
const CENTER = new Set(['d4', 'e4', 'd5', 'e5']);
const WIDE_CENTER = new Set([
  'c3', 'd3', 'e3', 'f3',
  'c4', 'd4', 'e4', 'f4',
  'c5', 'd5', 'e5', 'f5',
  'c6', 'd6', 'e6', 'f6',
]);
const HOME = {
  n: new Set(['b1', 'g1', 'b8', 'g8']),
  b: new Set(['c1', 'f1', 'c8', 'f8']),
};

export const PERSONAS = {
  hikaru: {
    id: 'hikaru',
    name: 'Coach Hikaru',
    short: 'Hikaru',
    emoji: '😎',
    tagline: 'read the position · understand the plan',
    lines: {
      best: [
        'Okay, look — this is the move.',
        'Alright, check this out.',
        'Oi, I found something good.',
      ],
      good: ['Yeah, that works.', 'Solid. I like it.', 'Okay, that’s fine.'],
      warn: ['Hmm. Hold up.', 'Okay, we have a problem.', 'Wait, look again.'],
      quiet: ['Let’s see what we’ve got.', 'Your move — I’m watching.'],
    },
    outros: ['Check their best reply before you commit.', 'Understand the idea, then calculate.', 'Your opponent gets a move, too.'],
  },
  mittens: {
    id: 'mittens',
    name: 'Mittens',
    short: 'Mittens',
    emoji: '🐱',
    tagline: 'chaos, traps, zero mercy',
    lines: {
      best: ['Purr. I smelled a tactic.', 'Meow. Watch my paw.', 'The cat has spoken.'],
      good: ['Purrfectly fine, human.', 'Mmm. Acceptable.', 'Not bad. For a human.'],
      warn: ['Meow. That was not it.', 'Hiss. Careful now.', 'I saw that. Bad human.'],
      quiet: ['Purr. Show me something.', 'Your turn, human.'],
    },
    outros: ['Trust the cat.', 'Purr.', 'Do it, or I sit on the board.'],
  },
};

const VERDICTS = {
  brilliant: { label: 'Brilliant', icon: '✦' },
  great: { label: 'Great', icon: '★' },
  best: { label: 'Best move', icon: '✅' },
  excellent: { label: 'Excellent', icon: '✅' },
  good: { label: 'Good', icon: '👍' },
  book: { label: 'Book move', icon: '📖' },
  inaccuracy: { label: 'Inaccuracy', icon: '⚠️' },
  mistake: { label: 'Mistake', icon: '❌' },
  blunder: { label: 'Blunder', icon: '💀' },
  unknown: { label: '', icon: '•' },
};

/* ------------------------------------------------------------------ */
/* Evaluation helpers                                                 */
/* ------------------------------------------------------------------ */

function cpOf(score) {
  if (!score) return 0;
  if (score.mate != null) return score.mate > 0 ? 10000 : -10000;
  return score.cp;
}

export function formatEval(score) {
  if (!score) return '0.00';
  if (score.type === 'mate') {
    return score.value > 0 ? `#${score.value}` : `#-${Math.abs(score.value)}`;
  }
  const pawns = (score.value || 0) / 100;
  return `${pawns >= 0 ? '+' : ''}${pawns.toFixed(2)}`;
}

/**
 * Classify a move by comparing the eval before and after it.
 * preEval/postEval are white-centric { cp, mate } objects (or null).
 */
export function classifyMove({ preEval, postEval, mover, playedUci, bestUci }) {
  if (bestUci && playedUci === bestUci) {
    return { key: 'best', ...VERDICTS.best, loss: 0 };
  }

  if (!preEval || !postEval) {
    return { key: 'unknown', ...VERDICTS.unknown, loss: null };
  }

  const before = cpOf(preEval);
  const after = cpOf(postEval);
  const loss = Math.max(0, Math.round(mover === 'w' ? before - after : after - before));
  const chance = score => winChancePercent({ type: score.mate != null ? 'mate' : 'cp', value: score.mate ?? score.cp });
  const chanceLoss = Math.max(0, (chance(preEval) - chance(postEval)) * (mover === 'w' ? 1 : -1));
  const sign = mover === 'w' ? 1 : -1;
  const missedMate = preEval.mate != null && preEval.mate * sign > 0 && !(postEval.mate != null && postEval.mate * sign > 0);

  let key = 'blunder';
  if (chanceLoss <= 2) key = 'excellent';
  else if (chanceLoss <= 5) key = 'good';
  else if (chanceLoss <= 10) key = 'inaccuracy';
  else if (chanceLoss <= 20) key = 'mistake';
  if (missedMate && ['excellent', 'good'].includes(key)) key = 'inaccuracy';

  return { key, ...VERDICTS[key], loss: preEval.mate != null || postEval.mate != null ? null : loss, chanceLoss, missedMate };
}

/**
 * Review uses the same white-centric evaluation loss as Coach, then adds two
 * deliberately conservative labels. A Brilliant move must be the engine's
 * top move and contain a genuine tactical sacrifice; a Great move must be
 * the top move and either be forced, create a forced mate, or clearly lead
 * the next candidate. These are local estimates, not Chess.com's proprietary
 * review labels.
 */
export function classifyReviewMove({
  preEval,
  postEval,
  mover,
  playedUci,
  bestUci,
  onlyMove = false,
  forcedMate = false,
  isSacrifice = false,
  bestGap = 0,
  isBook = false,
}) {
  const base = classifyMove({ preEval, postEval, mover, playedUci, bestUci });
  if (isBook && ['best', 'excellent', 'good'].includes(base.key)) {
    return { ...base, chanceLoss: base.chanceLoss ?? 0, key: 'book', ...VERDICTS.book };
  }
  if (base.key !== 'best') return base;
  let key = 'best';
  if (isSacrifice) key = 'brilliant';
  else if (onlyMove || forcedMate || bestGap >= 70) key = 'great';
  return { ...base, chanceLoss: 0, key, ...VERDICTS[key] };
}

// Verify a sacrifice across the whole reply line, including compensation.
// Ordinary exchanges and an unrelated hanging piece do not qualify.
export function reviewSacrifice(fen, playedUci, replyPv = []) {
  const game = new Chess(fen);
  const color = game.turn();
  const opponent = color === 'w' ? 'b' : 'w';
  const balance = () => game.board().flat().reduce((sum, piece) =>
    sum + (piece ? VALUE[piece.type] * (piece.color === color ? 1 : -1) : 0), 0);
  const initial = balance();
  try {
    const played = game.move({ from: playedUci.slice(0, 2), to: playedUci.slice(2, 4), promotion: playedUci[4] });
    if (!replyPv.length) return false;
    const replyUci = replyPv[0];
    const reply = game.move({ from: replyUci.slice(0, 2), to: replyUci.slice(2, 4), promotion: replyUci[4] });
    if (reply.to !== played.to || (VALUE[reply.captured] || 0) < 3 || initial - balance() < 2) return false;
    for (const uci of replyPv.slice(1, 8)) {
      game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      if (game.isCheckmate()) return game.turn() === opponent;
      if (balance() >= initial) return true;
      if (game.isGameOver()) break;
    }
  } catch {
    return false;
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* Position / move inspection                                         */
/* ------------------------------------------------------------------ */

function squareName(file, rank) {
  return String.fromCharCode(97 + file) + (rank + 1);
}

function squareCoord(square) {
  return [square.charCodeAt(0) - 97, Number(square[1]) - 1];
}

// Geometric attacks include the enemy king and defended friendly pieces.
// Legal moves on an artificially changed turn miss checks and king forks.
function attackedSquares(game, square, color) {
  const piece = game.get(square);
  if (!piece || piece.color !== color) return [];
  const result = [];
  const [file, rank] = squareCoord(square);
  const diagonal = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const straight = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const directions = piece.type === 'p' ? [[-1, color === 'w' ? 1 : -1], [1, color === 'w' ? 1 : -1]]
    : piece.type === 'n' ? [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]
    : piece.type === 'b' ? diagonal : piece.type === 'r' ? straight : [...diagonal, ...straight];
  const sliding = ['b', 'r', 'q'].includes(piece.type);
  for (const [dx, dy] of directions) {
    let x = file + dx;
    let y = rank + dy;
    while (x >= 0 && x < 8 && y >= 0 && y < 8) {
      const target = squareName(x, y);
      result.push(target);
      if (!sliding || game.get(target)) break;
      x += dx;
      y += dy;
    }
  }
  return result;
}

function attackedTargets(fen, square, mover) {
  const game = new Chess(fen);
  const enemy = mover === 'w' ? 'b' : 'w';
  const targets = [];
  for (const target of attackedSquares(game, square, mover)) {
    const piece = game.get(target);
    if (!piece || piece.color !== enemy) continue;
    targets.push({
      square: target,
      type: piece.type,
      value: VALUE[piece.type],
      defended: game.isAttacked(target, enemy),
    });
  }

  return targets;
}

function rayThreats(fen, square, mover) {
  const game = new Chess(fen);
  const piece = game.get(square);
  if (!piece || piece.color !== mover) return [];
  if (piece.type !== 'b' && piece.type !== 'r' && piece.type !== 'q') return [];

  const diagonals = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const orthogonals = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const dirs = [
    ...(piece.type === 'b' || piece.type === 'q' ? diagonals : []),
    ...(piece.type === 'r' || piece.type === 'q' ? orthogonals : []),
  ];

  const [fx, fy] = squareCoord(square);
  const threats = [];

  for (const [dx, dy] of dirs) {
    let x = fx + dx;
    let y = fy + dy;
    let first = null;

    while (x >= 0 && x < 8 && y >= 0 && y < 8) {
      const sq = squareName(x, y);
      const occupant = game.get(sq);
      if (occupant) {
        first = { square: sq, piece: occupant };
        break;
      }
      x += dx;
      y += dy;
    }

    if (!first || first.piece.color === piece.color) continue;

    let x2 = x + dx;
    let y2 = y + dy;
    let second = null;

    while (x2 >= 0 && x2 < 8 && y2 >= 0 && y2 < 8) {
      const sq = squareName(x2, y2);
      const occupant = game.get(sq);
      if (occupant) {
        second = { square: sq, piece: occupant };
        break;
      }
      x2 += dx;
      y2 += dy;
    }

    if (!second || second.piece.color === piece.color) continue;

    if (second.piece.type === 'k') {
      threats.push({ kind: 'pin', target: first, behind: second });
    } else if (
      first.piece.type === 'k' ||
      (VALUE[first.piece.type] >= 3 && VALUE[first.piece.type] > VALUE[second.piece.type])
    ) {
      threats.push({ kind: 'skewer', target: first, behind: second });
    }
  }

  return threats;
}

/**
 * Inspect the first move of a UCI line and describe what it does.
 */
export function inspectMove(fen, uci) {
  if (!uci) return null;
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promotion = uci.length > 4 ? uci[4] : undefined;

  const game = new Chess(fen);
  const before = new Chess(fen);
  let move;
  try {
    move = game.move({ from, to, promotion });
  } catch {
    return null;
  }
  if (!move) return null;

  const mover = move.color;
  const afterFen = game.fen();
  const targets = attackedTargets(afterFen, to, mover);
  const rays = rayThreats(afterFen, to, mover);

  const undefended = targets.filter((target) => !target.defended && target.type !== 'k');
  const majors = targets.filter((target) => target.value >= 3 || target.type === 'q');
  const fork =
    targets.length >= 2 &&
    (targets.some((target) => target.type === 'k') ||
      targets.some((target) => target.type === 'q') ||
      targets.filter((target) => target.value >= 3).length >= 2 ||
      undefended.reduce((sum, target) => sum + target.value, 0) >= 3);

  return {
    san: move.san,
    uci: move.from + move.to + (move.promotion || ''),
    piece: move.piece,
    from: move.from,
    to: move.to,
    color: mover,
    captured: move.captured || null,
    promotion: move.promotion || null,
    check: game.isCheck(),
    mate: game.isCheckmate(),
    castle: move.flags.includes('k') || move.flags.includes('q'),
    enPassant: move.flags.includes('e'),
    center: CENTER.has(to),
    wideCenter: WIDE_CENTER.has(to),
    development: (move.piece === 'n' || move.piece === 'b') && HOME[move.piece]?.has(from),
    targetCount: targets.length,
    targets,
    undefended,
    majors,
    fork,
    rays,
    controlledCenter: attackedSquares(game, to, mover).filter((sq) => CENTER.has(sq)),
    escapedAttack: before.isAttacked(from, game.turn()) && !game.isAttacked(to, game.turn()),
    attackedAfter: game.isAttacked(to, game.turn()),
    openedLines: openedBishopLines(before, game, move),
    fileActivity: rookFile(game, to, mover),
    pawnBreak: move.piece === 'p' && targets.some((target) => target.type === 'p'),
    newlyDefended: attackedSquares(game, to, mover).filter((sq) => {
      const piece = game.get(sq);
      return piece?.color === mover && piece.type !== 'k' && !before.attackers(sq, mover).includes(from);
    }),
  };
}

function describeMove(traits) {
  const parts = [];
  const pieceName = NAME[traits.piece];

  if (traits.mate) {
    return `It’s checkmate — the king has nowhere to run.`;
  }

  if (traits.castle) {
    parts.push(
      `The king leaves the centre and the rook joins the game. Castling does not guarantee safety: still check open files and the opponent’s attacking pieces.`
    );
  } else if (traits.promotion) {
    parts.push(`It promotes the pawn to a ${NAME[traits.promotion]} — a new piece enters the game.`);
  } else if (traits.captured) {
    const how = traits.enPassant ? 'en passant ' : '';
    parts.push(`It captures the ${NAME[traits.captured]} ${how}on ${traits.to}.`);
  } else {
    parts.push(`The ${pieceName} goes to ${traits.to}.`);
  }

  if (!traits.castle && !traits.promotion) {
    if (traits.development) {
      parts.push(`It activates a back-rank piece, so more of your army can influence the position.`);
    } else if (traits.center) {
      parts.push(`It takes a central square, which gives you space and activity.`);
    } else if (traits.wideCenter) {
      parts.push(`It controls part of the centre.`);
    }
  }

  if (traits.check && !traits.mate) {
    parts.push(`The opponent must answer the check. Calculate that reply before assuming the attack continues.`);
  }

  if (traits.fork) {
    const names = traits.targets
      .filter((target) => target.type === 'k' || target.value >= 3 || !target.defended)
      .sort((a, b) => (b.type === 'k' ? 100 : b.value) - (a.type === 'k' ? 100 : a.value))
      .slice(0, 2)
      .map((target) => `${NAME[target.type]} on ${target.square}`)
      .join(' and ');
    parts.push(`It creates a fork pattern: the ${pieceName} attacks the ${names} at the same time. Check whether the opponent can capture the attacker or answer with a stronger threat.`);
  } else if (traits.undefended.length) {
    const target = traits.undefended.sort((a, b) => b.value - a.value)[0];
    parts.push(`It attacks the undefended ${NAME[target.type]} on ${target.square}.`);
  } else if (traits.majors.length) {
    const target = traits.majors.sort((a, b) => b.value - a.value)[0];
    parts.push(`It puts pressure on the ${NAME[target.type]} on ${target.square}.`);
  }

  for (const ray of traits.rays.slice(0, 1)) {
    if (ray.kind === 'pin') {
      parts.push(
        `It pins the ${NAME[ray.target.piece.type]} on ${ray.target.square} to the king: moving it off this line would expose check. A pinned piece may still move along the pin or capture the attacker.`
      );
    } else if (ray.kind === 'skewer') {
      parts.push(
        `It lines up the ${NAME[ray.target.piece.type]} on ${ray.target.square} and the ${NAME[ray.behind.piece.type]} behind it — a skewer.`
      );
    }
  }

  if (traits.controlledCenter.length) parts.push(`From ${traits.to}, it attacks ${traits.controlledCenter.join(' and ')} in the centre. Those squares matter for piece activity and pawn breaks.`);
  if (traits.escapedAttack) parts.push(`It also takes the ${pieceName} away from an attacked square to one that is not currently attacked.`);
  if (traits.openedLines.length) parts.push(`Moving the pawn opens a diagonal for the ${traits.openedLines.map((sq) => `bishop on ${sq}`).join(' and ')}. That makes future development possible; it does not mean the bishop is already developed.`);
  if (traits.fileActivity) parts.push(`The rook reaches a ${traits.fileActivity} file: ${traits.fileActivity === 'open' ? 'neither side has a pawn on it' : 'your own pawns no longer block it'}. Look for entry squares and targets along the file.`);
  if (traits.pawnBreak) parts.push('This pawn move challenges an enemy pawn directly. If an exchange follows, check which file or diagonal opens and whose pieces can use it first.');
  if (traits.newlyDefended.length && !traits.mate) parts.push(`From its new square it also defends ${traits.newlyDefended.slice(0, 3).join(', ')}. Supporting another piece or pawn can be as useful as making a direct threat.`);
  if (traits.attackedAfter && !traits.mate) parts.push(`The destination ${traits.to} is attacked. The continuation matters: do not assume the piece is safe simply because this is the engine’s choice.`);
  if (parts.length === 1) parts.push(`The continuation below shows the engine’s concrete follow-up. Judge this quiet move by the position it leads to, rather than by a general rule alone.`);

  return parts.join(' ');
}

function loosePieces(fen, turn) {
  const game = new Chess(fen);
  const enemy = turn === 'w' ? 'b' : 'w';
  const loose = [];

  for (const row of game.board()) {
    for (const piece of row) {
      if (!piece || piece.color !== turn || piece.type === 'k') continue;
      const attackers = game.attackers(piece.square, enemy);
      if (!attackers.length) continue;
      const defenders = game.attackers(piece.square, turn);
      if (defenders.length) continue;
      loose.push({
        square: piece.square,
        type: piece.type,
        value: VALUE[piece.type],
      });
    }
  }

  return loose.sort((a, b) => b.value - a.value);
}

function sideName(color) {
  return color === 'w' ? 'White' : 'Black';
}

function describeEdge(moverScore) {
  if (moverScore?.type === 'mate') {
    return moverScore.value > 0 ? 'a forced mate' : 'a lost position';
  }
  const cp = moverScore?.value || 0;
  if (cp >= 200) return 'a winning advantage';
  if (cp >= 80) return 'a clear advantage';
  if (cp >= 25) return 'a slight edge';
  if (cp > -25) return 'a balanced position';
  if (cp > -80) return 'a slightly worse position';
  if (cp > -200) return 'a clear disadvantage';
  return 'a lost position';
}

function materialBalance(fen) {
  const game = new Chess(fen);
  let white = 0;
  let black = 0;
  for (const row of game.board()) {
    for (const piece of row) {
      if (!piece || piece.type === 'k') continue;
      if (piece.color === 'w') white += VALUE[piece.type];
      else black += VALUE[piece.type];
    }
  }
  return white - black;
}

function phaseOf(fen, moveNumber) {
  const game = new Chess(fen);
  let nonPawn = 0;
  let total = 0;
  for (const row of game.board()) {
    for (const piece of row) {
      if (!piece || piece.type === 'k') continue;
      total += 1;
      if (piece.type !== 'p') nonPawn += 1;
    }
  }
  if (total <= 10 || nonPawn <= 6) return 'endgame';
  if (moveNumber <= 12 && total >= 24) return 'opening';
  return 'middlegame';
}

function piecesOf(game, color, type) {
  return game.board().flat().filter((piece) => piece && piece.color === color && (!type || piece.type === type));
}

function openedBishopLines(before, after, move) {
  if (move.piece !== 'p') return [];
  return piecesOf(after, move.color, 'b').filter((bishop) => {
    const prior = attackedSquares(before, bishop.square, move.color).filter((sq) => !before.get(sq));
    const next = attackedSquares(after, bishop.square, move.color).filter((sq) => !after.get(sq));
    return next.length > prior.length;
  }).map((piece) => piece.square);
}

function rookFile(game, square, color) {
  if (game.get(square)?.type !== 'r') return null;
  const pawns = game.board().flat().filter((p) => p?.type === 'p' && p.square[0] === square[0]);
  if (pawns.some((p) => p.color === color)) return null;
  return pawns.length ? 'semi-open' : 'open';
}

function pawnStructure(game, color) {
  const pawns = piecesOf(game, color, 'p');
  const enemyPawns = piecesOf(game, color === 'w' ? 'b' : 'w', 'p');
  const files = pawns.map((p) => squareCoord(p.square)[0]);
  const direction = color === 'w' ? 1 : -1;
  return {
    isolated: pawns.filter((p) => {
      const file = squareCoord(p.square)[0];
      return !files.includes(file - 1) && !files.includes(file + 1);
    }),
    doubled: pawns.filter((p) => files.filter((file) => file === squareCoord(p.square)[0]).length > 1),
    passed: pawns.filter((p) => {
      const [file, rank] = squareCoord(p.square);
      return !enemyPawns.some((enemy) => {
        const [enemyFile, enemyRank] = squareCoord(enemy.square);
        return Math.abs(enemyFile - file) <= 1 && (enemyRank - rank) * direction > 0;
      });
    }).sort((a, b) => direction * (Number(b.square[1]) - Number(a.square[1]))),
  };
}

function positionLesson(fen, turn, phase) {
  const game = new Chess(fen);
  const items = [];
  if (game.isCheck()) items.push('First priority: your king is in check. Only moves that remove the check are legal; an attacking idea elsewhere must wait.');
  const ownLoose = loosePieces(fen, turn);
  const enemy = turn === 'w' ? 'b' : 'w';
  const enemyLoose = loosePieces(fen, enemy);
  if (ownLoose.length) items.push(`Safety scan: your ${NAME[ownLoose[0].type]} on ${ownLoose[0].square} is attacked with no geometric defender. Compare a retreat, protection, or a forcing reply; this alone does not prove that it will be lost.`);
  if (enemyLoose.length) items.push(`Potential target: the opposing ${NAME[enemyLoose[0].type]} on ${enemyLoose[0].square} is attacked and undefended. Verify that taking it is legal and does not allow a stronger reply.`);
  if (phase === 'opening') {
    const undeveloped = piecesOf(game, turn).filter((p) => HOME[p.type]?.has(p.square));
    if (undeveloped.length) items.push(`Development: ${undeveloped.map((p) => `${NAME[p.type]} ${p.square}`).join(', ')} ${undeveloped.length === 1 ? 'is' : 'are'} still on original minor-piece squares. Look for useful development that also controls the centre or meets a threat.`);
    const king = piecesOf(game, turn, 'k')[0];
    if (king?.square === (turn === 'w' ? 'e1' : 'e8')) items.push('King safety: your king is still on its starting square. Prepare castling if available, and be cautious about opening central files before it is safe.');
  }
  const pawns = pawnStructure(game, turn);
  if (pawns.passed.length) items.push(`Passed pawn: ${pawns.passed[0].square} has no enemy pawn ahead on its own or adjacent files. Support it before advancing; a passed pawn can still be blockaded or captured by pieces.`);
  if (pawns.isolated.length) items.push(`Pawn structure: ${pawns.isolated.map((p) => p.square).join(', ')} ${pawns.isolated.length === 1 ? 'is isolated' : 'are isolated'}—there is no friendly pawn on an adjacent file. Pieces must help defend ${pawns.isolated.length === 1 ? 'it' : 'them'}; activity can compensate for this weakness.`);
  else if (pawns.doubled.length) items.push(`Pawn structure: doubled pawns on ${pawns.doubled.map((p) => p.square).join(', ')} cannot protect one another directly. Consider their mobility and the open files they leave, rather than treating them as automatically bad.`);
  if (phase === 'endgame') items.push('Endgame priorities: count material, identify passed pawns, and calculate king activity. Centralise the king only when checks and pawn races allow it.');
  if (!items.length) items.push('Scan both sides’ checks, captures, and threats first. Then compare piece activity and pawn breaks. A quiet improving move is useful only if it also survives the opponent’s strongest reply.');
  return items.slice(0, 4);
}

/** Replay only legal engine moves; each frame carries its own position. */
export function explainVariation(fen, pv = [], maxPlies = 6) {
  const game = new Chess(fen);
  const steps = [];
  let previous = null;
  for (const uci of pv.slice(0, maxPlies)) {
    if (game.isGameOver()) break;
    const beforeFen = game.fen();
    const traits = inspectMove(beforeFen, uci);
    if (!traits) break;
    let label = `${game.moveNumber()}${game.turn() === 'w' ? '.' : '…'} ${traits.san}`;
    const move = game.move({ from: traits.from, to: traits.to, promotion: traits.promotion || undefined });
    let note = describeMove(traits);
    if (previous?.captured && traits.captured && traits.to === previous.to) {
      note = `This recaptures on ${traits.to}. ${note} Count the whole exchange, not just the material taken on the first move.`;
    } else if (previous?.check) {
      note = `This answers the check. ${note}`;
    }
    steps.push({ uci, label, san: move.san, color: move.color, from: move.from, to: move.to, fen: game.fen(), note });
    previous = traits;
  }
  const finalBalance = materialBalance(game.fen());
  const startBalance = materialBalance(fen);
  const perspective = fen.split(' ')[1] === 'w' ? 1 : -1;
  const materialChange = (finalBalance - startBalance) * perspective;
  const materialText = materialChange === 0
    ? 'The material balance is unchanged in this displayed line; the difference lies in activity, safety, pawn structure, or a later tactic.'
    : `In this displayed line, ${sideName(fen.split(' ')[1])} ${materialChange > 0 ? 'gains' : 'gives up'} ${Math.abs(materialChange)} point${Math.abs(materialChange) === 1 ? '' : 's'} of net material. This is a partial continuation: a recapture or compensation may come later.`;
  return { steps, materialChange, summary: game.isCheckmate() ? `${sideName(game.turn() === 'w' ? 'b' : 'w')} delivers checkmate in the displayed line.` : materialText };
}

function lessonQuestion(traits, continuation) {
  if (traits.mate) return { question: 'Why can the opponent not escape the final check?', answer: 'A legal checkmate position has no legal king move, capture of the checking piece, or interposition that removes every check. Try each of those three defences on the final position.' };
  if (traits.fork) return { question: 'Which two targets are attacked, and can the opponent remove the attacker?', answer: `${traits.targets.map((t) => `${NAME[t.type]} ${t.square}`).join(', ')} are attacked. A double attack becomes a material gain only if the opponent cannot neutralise both threats or create a stronger one. ${continuation.steps[1] ? `The engine tests ${continuation.steps[1].label} as the reply.` : 'Calculate the strongest legal defence.'}` };
  if (traits.openedLines.length) return { question: 'Besides moving a pawn, which piece gains a route into the game?', answer: `The bishop${traits.openedLines.length > 1 ? 's' : ''} on ${traits.openedLines.join(' and ')} gain${traits.openedLines.length > 1 ? '' : 's'} diagonal space. Look at the newly cleared squares; development and central control often explain a pawn move better than the pawn alone.` };
  if (traits.rays.some((r) => r.kind === 'pin')) return { question: 'Why is the pinned piece restricted, and what can it still do?', answer: 'Moving off the line would expose its king to check. It may still capture the pinning piece or move along the line when legal, and another piece can sometimes break the pin.' };
  return { question: `After ${traits.san}, what is the opponent’s best defence and your next idea?`, answer: continuation.steps[1] ? `The engine’s sample defence is ${continuation.steps[1].label}.${continuation.steps[2] ? ` Then ${continuation.steps[2].label}: ${continuation.steps[2].note}` : ' Reassess checks, captures, and threats in that position.'} This is one line against strong resistance, not a promise that the opponent will play it.` : 'The supplied analysis does not contain a reply. Search deeper and compare the opponent’s checks, captures, and threats before committing.' };
}

function compareCandidate(best, candidate, bestTraits, traits, bestLine, line) {
  let ranking;
  if (best.score?.type === 'mate' || candidate.score?.type === 'mate') {
    if (best.score?.type === 'mate' && candidate.score?.type === 'mate' && best.score.value === candidate.score.value) ranking = 'Both moves have the same reported mate score; this search does not establish a unique best choice.';
    else ranking = `The engine reports ${formatEval(best.score)} after ${bestTraits.san}, versus ${formatEval(candidate.score)} after ${traits.san}. Mate scores describe a mating sequence rather than a pawn advantage.`;
  } else {
    const loss = Math.max(0, (best.score?.value || 0) - (candidate.score?.value || 0));
    ranking = loss <= 20
      ? `${traits.san} is also a close choice: only ${(loss / 100).toFixed(2)} pawns of evaluation behind ${bestTraits.san}. There is no strong reason to call it a mistake at this depth.`
      : `${bestTraits.san} scores ${formatEval(best.score)}, while ${traits.san} scores ${formatEval(candidate.score)}: a ${(loss / 100).toFixed(2)}-pawn evaluation gap in your favour for the main move.`;
  }
  const differences = [];
  if (bestTraits.mate && !traits.mate) differences.push(`${bestTraits.san} ends the game immediately; ${traits.san} does not.`);
  if (bestTraits.escapedAttack && !traits.escapedAttack) differences.push(`The main move moves an attacked ${NAME[bestTraits.piece]} to an unattacked square; this alternative does not make that same escape.`);
  if (bestTraits.development && !traits.development) differences.push(`The main move develops the ${NAME[bestTraits.piece]} from ${bestTraits.from}. The alternative ${traits.captured ? 'captures material' : `moves the ${NAME[traits.piece]}`} instead, so compare that benefit against bringing another piece into play.`);
  if (bestTraits.fork && !traits.fork) differences.push(`The main move creates a double-attack pattern that the alternative does not. The reply still needs to confirm whether material can be won.`);
  const extraCenter = bestTraits.controlledCenter.filter((sq) => !traits.controlledCenter.includes(sq));
  if (extraCenter.length) differences.push(`From its destination the main mover attacks ${extraCenter.join(', ')}; the alternative mover does not attack ${extraCenter.length === 1 ? 'that square' : 'those squares'} from its destination.`);
  if (bestTraits.castle && !traits.castle) differences.push('The main move castles immediately; the alternative spends this tempo on another task. Compare the safety of the king before opening the centre.');
  if (bestTraits.fileActivity && !traits.fileActivity) differences.push(`The main move puts a rook on a ${bestTraits.fileActivity} file. This alternative does not achieve the same rook placement.`);
  const items = [`What ${traits.san} does: ${describeMove(traits)}`, ...differences.slice(0, 2)];
  if (line.steps[1]) items.push(`If you choose ${traits.san}, prepare for ${line.steps[1].label}. ${line.steps[2] ? `Your sample follow-up is ${line.steps[2].label}.` : ''}`);
  if (bestLine.steps[1]) items.push(`With ${bestTraits.san}, the engine instead tests ${bestLine.steps[1].label}${bestLine.steps[2] ? ` and your ${bestLine.steps[2].label}` : ''}. Compare these resulting positions on the study board.`);
  if (bestLine.materialChange !== line.materialChange) items.push(`Within the displayed continuation, your net material change is ${bestLine.materialChange > 0 ? '+' : ''}${bestLine.materialChange} for the main line and ${line.materialChange > 0 ? '+' : ''}${line.materialChange} for this alternative. Later recaptures or compensation may change that count.`);
  return { icon: '⚖️', title: `Why ${bestTraits.san} over ${traits.san}?`, text: ranking, items, collapsible: true, comparison: true };
}

function waitingLesson({ fen, lines, playerColor, review, persona, opening, depth }) {
  const person = PERSONAS[persona] || PERSONAS.hikaru;
  const side = sideName(playerColor);
  const previous = review?.fen?.split(' ')[1] === playerColor ? review : null;
  const lesson = previous?.lines?.length ? buildCoach({
    fen: previous.fen, lines: previous.lines, playerColor, persona,
    opening: previous.opening, depth: previous.depth,
  }) : { persona: person, mood: 'quiet', blocks: [], variations: [], stats: null, question: null };
  const feedback = [];
  if (previous?.playedUci) {
    const move = inspectMove(previous.fen, previous.playedUci);
    const verdict = previous.verdict;
    feedback.push({ icon: verdict?.icon || '🔎', title: `Your last move: ${previous.san || move?.san || '—'}`, text: `${verdict?.label ? `${verdict.label}. ` : ''}${move ? describeMove(move) : ''}${verdict?.bestSan && verdict.bestSan !== move?.san ? ` Before your move, the engine preferred ${verdict.bestSan}.` : ''}${verdict?.loss != null ? ` Evaluation difference: ${(verdict.loss / 100).toFixed(2)} pawns, not necessarily material lost.` : ''}` });
  }
  const reply = lines[0]?.pv?.[0] ? inspectMove(fen, lines[0].pv[0]) : null;
  const threatNotes = [];
  if (reply?.mate) threatNotes.push('That reply would deliver checkmate against your king.');
  else if (reply?.check) threatNotes.push('It would check your king, so you would need to answer the check.');
  if (reply?.captured) threatNotes.push(`It would capture your ${NAME[reply.captured]} on ${reply.to}.`);
  if (reply?.fork) threatNotes.push(`It would attack multiple targets: ${reply.targets.map((target) => `${NAME[target.type]} ${target.square}`).join(', ')}.`);
  if (reply && !threatNotes.length) threatNotes.push(`Their ${NAME[reply.piece]} would move to ${reply.to}${reply.controlledCenter.length ? ` and attack ${reply.controlledCenter.join(', ')} in the centre` : ''}. Recheck the threats to your pieces after it is played.`);
  feedback.push({ icon: '🛡️', title: 'What you should prepare for', text: reply
    ? `One strong reply you may face is ${reply.san}. ${threatNotes.join(' ')} Wait for the actual move before choosing your next move.`
    : `It is the opponent’s turn. Watch for checks, captures, and threats against ${side}; your next recommendation will be based on the move actually played.` });
  if (previous?.lines?.length) feedback.push({ icon: '↩️', title: `Review your decision before ${previous.san || 'your last move'}`, text: 'The comparisons and study board below refer to your previous position. They let you compare your choices while waiting; they are not moves to play in the current position.' });
  return {
    ...lesson, persona: person, intro: '', waiting: true,
    headline: `Coaching ${side} at the bottom. Opponent to move${previous?.san ? ` — reviewing your ${previous.san}` : ''}.`,
    blocks: [...feedback, ...lesson.blocks], studyFen: previous?.fen,
  };
}

/* ------------------------------------------------------------------ */
/* Main builder                                                       */
/* ------------------------------------------------------------------ */

function pick(list, seed) {
  if (!list?.length) return '';
  return list[Math.abs(seed) % list.length];
}

function seedOf(text) {
  let seed = 0;
  for (let i = 0; i < text.length; i++) seed = (seed * 31 + text.charCodeAt(i)) % 100000;
  return seed;
}

export function buildCoach({
  fen,
  lines = [],
  opening = null,
  verdict = null,
  persona = 'hikaru',
  depth = 0,
  lastMove = null,
  playerColor = fen.split(' ')[1],
  review = null,
}) {
  const person = PERSONAS[persona] || PERSONAS.hikaru;
  const turn = fen.split(' ')[1] || 'w';
  const seed = seedOf(fen) + (verdict?.key ? verdict.key.length * 7 : 0);

  let mood = 'best';
  if (verdict && ['inaccuracy', 'mistake', 'blunder'].includes(verdict.key)) {
    mood = 'warn';
  } else if (verdict && ['good', 'excellent'].includes(verdict.key)) {
    mood = 'good';
  }

  const best = lines[0];
  const position = new Chess(fen);
  if (position.isGameOver()) {
    return {
      persona: person, mood: 'quiet', intro: '',
      headline: position.isCheckmate() ? 'Checkmate. Let’s review how the attack worked.' : 'This position is drawn. Review the decisions that led here.',
      blocks: [{ icon: '🏁', title: 'Review the finish', text: 'Go back one or two moves and ask which defensive resource disappeared. Study the critical decision rather than memorising only the final move.' }],
      variations: [], question: null, stats: null,
    };
  }
  if (turn !== playerColor) return waitingLesson({ fen, lines, playerColor, review, persona, opening, depth });
  if (!best?.pv?.length) {
    return {
      persona: person,
      mood: 'quiet',
      intro: pick(person.lines.quiet, seed),
      headline: 'Give me a second, I’m still calculating…',
      blocks: [],
      stats: null,
    };
  }

  const traits = inspectMove(fen, best.pv[0]);

  const moverScore = best.score;
  const probability = winChancePercent(moverScore);
  const scoreText = formatEval(moverScore);
  const phase = phaseOf(fen, Number(fen.split(' ')[5]) || 1);
  const continuation = explainVariation(fen, best.pv);
  const variations = lines.slice(0, 4).map((line, index) => ({
    id: `${index}:${line.pv[0]}`, label: index === 0 ? 'Main idea' : `Alternative ${index}`,
    san: inspectMove(fen, line.pv[0])?.san || '—', score: formatEval(line.score),
    ...explainVariation(fen, line.pv),
  })).filter((line) => line.steps.length);

  const blocks = [];

  /* 1. Feedback on the move that was just played */
  if (verdict && verdict.key !== 'unknown') {
    let text = '';
    if (verdict.key === 'best') {
      text = `You played the engine’s top move. Exactly what it wanted.`;
    } else if (verdict.key === 'book') {
      text = `You’re still following opening theory — this is a known book move.`;
    } else {
      const pawns = (verdict.loss / 100).toFixed(1);
      if (verdict.chanceLoss != null) {
        text = `Estimated chances fell by ${verdict.chanceLoss.toFixed(1)} percentage points.`;
        if (verdict.loss != null) text += ` The engine evaluation changed by ${pawns} pawns; this is not necessarily material lost.`;
        if (verdict.missedMate) text += ' A forced mate was available before this move; the new search no longer confirms it.';
      } else {
        if (verdict.key === 'excellent') {
          text = `Only about ${pawns} pawns below the engine’s choice — practically perfect.`;
        } else if (verdict.key === 'good') {
          text = `About ${pawns} pawns below the best move. Nothing to worry about.`;
        } else if (verdict.key === 'inaccuracy') {
          text = `You gave up roughly ${pawns} pawns of evaluation.`;
        } else if (verdict.key === 'mistake') {
          text = `The evaluation worsens by about ${pawns} pawns compared with the earlier engine assessment.`;
        } else {
          text = `The evaluation worsens sharply, by roughly ${pawns} pawns. That is an evaluation change, not necessarily material actually lost.`;
        }
      }
      if (verdict.bestSan) text += ` The engine preferred ${verdict.bestSan}.`;
      text += ` (${verdict.label})`;
    }
    if (lastMove?.beforeFen && lastMove?.playedUci) {
      const played = inspectMove(lastMove.beforeFen, lastMove.playedUci);
      if (played) text += ` What your move did: ${describeMove(played)}`;
      if (['inaccuracy', 'mistake', 'blunder'].includes(verdict.key) && traits) {
        text += ` Now ${sideName(turn)} can respond with ${traits.san}. ${describeMove(traits)}`;
      }
    }
    blocks.push({ icon: verdict.icon, title: `Your last move: ${verdict.playedSan || '—'}`, text });
  }

  blocks.push({ icon: '🔎', title: 'Read the position first', text: 'Before choosing a move, ask: what changed, what is threatened, and which pieces need help?', items: positionLesson(fen, turn, phase) });

  /* 2. Why the engine likes this move */
  if (traits) {
    blocks.push({
      icon: '🎯',
      title: `Why ${traits.san}?`,
      text: describeMove(traits),
    });
  }

  /* Compare three alternatives against the same main choice. */
  if (traits) lines.slice(1, 4).forEach((candidate) => {
    const candidateTraits = inspectMove(fen, candidate.pv?.[0]);
    if (!candidateTraits) return;
    blocks.push(compareCandidate(best, candidate, traits, candidateTraits, continuation, explainVariation(fen, candidate.pv)));
  });

  /* 4. Plan for the side to move */
  if (opening) {
    const plan = turn === 'w' ? opening.white : opening.black;
    blocks.push({ icon: '🧭', title: 'Plan', text: plan, items: [continuation.steps[2] ? `Concrete next step in the engine line: ${continuation.steps[2].label}. ${continuation.steps[2].note}` : 'After the opponent replies, reassess the position before continuing the opening plan.', 'This opening plan is background knowledge. Check the current tactics before following a familiar setup.'] });
  } else if (traits) {
    blocks.push({
      icon: '🧭',
      title: 'Plan',
      text: planForPosition(fen, turn, traits),
      items: continuation.steps[2] ? [`After ${continuation.steps[1].label}, the sample follow-up is ${continuation.steps[2].label}. ${continuation.steps[2].note}`] : [],
    });
  }

  /* 5. Loose pieces / warnings */
  const loose = loosePieces(fen, turn);
  if (loose.length) {
    const worst = loose[0];
    const others = loose.slice(1, 2).map((piece) => `${NAME[piece.type]} on ${piece.square}`);
    let text = `Your ${NAME[worst.type]} on ${worst.square} is attacked and has no defender.`;
    if (others.length) text += ` Also check the ${others[0]}.`;
    text += ` Check whether a retreat, defence, or forcing counter-threat is best. An attacked piece is a warning to calculate, not automatic proof of a loss.`;
    blocks.push({ icon: '⚠️', title: 'Watch out', text });
  }

  /* 6. Evaluation snapshot */
  const balance = materialBalance(fen);
  let evalText = `${sideName(turn)} has ${describeEdge(moverScore)} — ${scoreText} from the side-to-move perspective. The ${probability.toFixed(1)}% figure is an evaluation-based estimate, not a measured chance that you personally win.`;
  if (Math.abs(balance) >= 1) {
    const leader = balance > 0 ? 'White' : 'Black';
    evalText += ` ${leader} is up ${Math.abs(balance)} point${Math.abs(balance) === 1 ? '' : 's'} of material.`;
  }
  evalText += ` We’re in the ${phase}.`;
  if (depth) evalText += ` (depth ${depth})`;
  evalText += ' A line is a sample against strong resistance; shallow searches and later moves can change the assessment.';
  blocks.push({ icon: '📊', title: 'Position', text: evalText, collapsible: true });

  /* 7. Opening note */
  if (opening) {
    const idea = opening.ideas[0] ? ` Key idea: ${opening.ideas[0]}.` : '';
    const trap = opening.trap ? ` Trap to know: ${opening.trap}` : '';
    blocks.push({
      icon: '📖',
      title: `${opening.name} (${opening.eco})`,
      text: `${opening.summary}${idea}${trap}`,
      collapsible: true,
    });
  }

  return {
    persona: person,
    mood,
    intro: pick(person.lines[mood] || person.lines.best, seed),
    outro: pick(person.outros, seed + 3),
    headline: `Play ${traits?.san || 'the engine’s move'}${traits?.mate ? ' — that’s mate!' : '.'}`,
    blocks,
    variations,
    studyFen: fen,
    question: traits ? lessonQuestion(traits, continuation) : null,
    stats: {
      scoreText,
      probability,
      depth,
      phase,
      bestSan: traits?.san || null,
    },
  };
}

function planForPosition(fen, turn, traits) {
  const phase = phaseOf(fen, Number(fen.split(' ')[5]) || 1);
  const balance = materialBalance(fen);

  if (phase === 'opening') {
    return 'Bring inactive minor pieces into play, contest the centre, and make a king-safety decision. Opening the centre can be strong when you are better developed; check tactics before delaying or rushing the break.';
  }
  if (phase === 'endgame') {
    return 'Activate the king, push passed pawns, and attack weak pawns. In the endgame, every tempo and every pawn counts.';
  }

  if (Math.abs(balance) >= 3) {
    const leader = balance > 0 ? 'White' : 'Black';
    const ahead = (turn === 'w' && balance > 0) || (turn === 'b' && balance < 0);
    if (ahead) {
      return `${leader} is materially ahead: trade pieces, simplify, and steer toward a winning endgame rather than allowing counterplay.`;
    }
    return `${leader} is materially ahead: you need active play, complications and concrete chances — avoid a quiet game.`;
  }
  if (traits?.check || traits?.fork) {
    return 'Keep the initiative: follow up with forcing moves (checks, captures, threats) before your opponent can reorganise.';
  }
  return 'Improve your worst-placed piece, fight for an open file or a strong outpost, and only then start a pawn break.';
}
