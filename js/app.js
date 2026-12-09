import { Chess } from '../vendor/chess.js';
import { StockfishEngine } from './engine.js';
import { PUZZLES } from './puzzles.js';
import { OPENINGS, findOpening, searchOpenings } from './openings.js';
import { buildCoach, classifyMove, classifyReviewMove, reviewSacrifice, PERSONAS } from './coach.js';
import { evaluationBarState, winChancePercent } from './evaluation.js';
import { findForcedMate } from './mate.js';
import { PieceDrag, snapshotPieces, animatePiece, fadeCapture } from './board-motion.js';

/* ------------------------------------------------------------------ */
/* Constants                                                          */
/* ------------------------------------------------------------------ */

const DEFAULT_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const SVG_NS = 'http://www.w3.org/2000/svg';

// Stability tuning for live analysis.
const RENDER_INTERVAL_MS = 120; // throttle UI updates while Stockfish searches
const HYSTERESIS_PP = 3; // percentage points a rival move needs to take over the top line
const ANALYSIS_CANDIDATES = 4; // Main recommendation plus three alternatives.

const LEVELS = [
  { label: '1 — Beginner', skill: 0, depth: 1 },
  { label: '2 — Casual', skill: 2, depth: 3, movetime: 250 },
  { label: '3 — Easy', skill: 4, depth: 5, movetime: 500 },
  { label: '4 — Club', skill: 7, depth: 8, movetime: 800 },
  { label: '5 — Intermediate', skill: 10, depth: 11, movetime: 1400 },
  { label: '6 — Advanced', skill: 14, depth: 14, movetime: 2200 },
  { label: '7 — Strong', skill: 17, depth: 18, movetime: 3500 },
  { label: '8 — Maximum', skill: 20, depth: 22, movetime: 6000 },
];

/* ------------------------------------------------------------------ */
/* State                                                              */
/* ------------------------------------------------------------------ */

const state = {
  startFen: DEFAULT_FEN,
  moves: [],
  ply: 0,
  game: new Chess(),
  flipped: false,
  selected: null,
  legalTargets: [],
  mode: 'analyze',
  autoAnalyze: true,
  depth: 14,
  analysisToken: 0,
  analysisBusy: false,
  analysisTimer: null,
  bestUci: null,
  arrowUci: null,
  engineReady: false,
  engineThinking: false,
  userColor: 'w',
  level: 4,
  playToken: 0,
  pendingPromotion: null,
};

const puzzleState = {
  index: 0,
  data: null,
  step: 0,
  userTurn: false,
  solved: false,
  busy: false,
  showingSolution: false,
  replyTimer: null,
};

// Holds what is currently drawn so live searches don't flicker between
// near-equal moves. A new #1 move must either lead clearly or repeat at
// two consecutive depths before the panel switches to it.
const analysisView = {
  set: [],
  fen: null,
  depth: 0,
  bestCandidate: null,
  bestStreak: 0,
  candidateDepth: 0,
  lastRender: 0,
};

const coachState = {
  persona: 'hikaru',
  evalCache: new Map(),
  lastMove: null,
  verdict: null,
  opening: null,
  libraryFilter: 'all',
  librarySelected: null,
  lesson: null,
  lessonKey: null,
  variation: 0,
  step: 0,
  view: 'idea',
};

const REVIEW_CATEGORIES = [
  ['brilliant', 'Brilliant'],
  ['great', 'Great'],
  ['best', 'Best'],
  ['excellent', 'Excellent'],
  ['good', 'Good'],
  ['book', 'Book'],
  ['inaccuracy', 'Inaccuracy'],
  ['mistake', 'Mistake'],
  ['blunder', 'Blunder'],
];

const REVIEW_MARKS = {
  brilliant: '✦', great: '★', best: '◆', excellent: 'Ex', good: 'Gd',
  book: 'Bk', inaccuracy: '!', mistake: '×', blunder: '!!',
};

const reviewState = {
  token: 0,
  running: false,
  results: null,
  filter: null,
};

/* ------------------------------------------------------------------ */
/* DOM                                                                */
/* ------------------------------------------------------------------ */

const $ = (selector) => document.querySelector(selector);
const boardEl = $('#board');
const arrowsEl = $('#arrows');
const squares = [];
let lastBoardState = null;
let dragOrigin = null;
let boardMotionIntent = null;

const engine = new StockfishEngine('vendor/stockfish/stockfish-19-lite-single.js');
const pieceDrag = new PieceDrag(boardEl, {
  canStart: name => canDragFrom(name) && !state.game.isGameOver() && !state.pendingPromotion,
  context: () => `${state.game.fen()}|${state.flipped}|${state.mode}`,
  select: name => {
    state.selected = name;
    state.legalTargets = state.game.moves({ square: name, verbose: true });
    renderBoard();
  },
  deselect: clearSelection,
  isLegal: (from, to) => from !== to && state.selected === from && state.legalTargets.some(move => move.to === to),
  drop: (from, to, rect) => {
    dragOrigin = { from, to, rect };
    try { userMove(from, to); } finally { dragOrigin = null; }
  },
});

/* ------------------------------------------------------------------ */
/* Board geometry                                                     */
/* ------------------------------------------------------------------ */

function squareName(index) {
  const row = Math.floor(index / 8);
  const col = index % 8;
  const file = state.flipped ? 7 - col : col;
  const rank = state.flipped ? row : 7 - row;
  return String.fromCharCode(97 + file) + (rank + 1);
}

function squareIndex(name) {
  const file = name.charCodeAt(0) - 97;
  const rank = Number(name[1]) - 1;
  const col = state.flipped ? 7 - file : file;
  const row = state.flipped ? rank : 7 - rank;
  return row * 8 + col;
}

function squareEl(name) {
  return squares[squareIndex(name)];
}

function centerOf(name) {
  const file = name.charCodeAt(0) - 97;
  const rank = Number(name[1]) - 1;
  const x = state.flipped ? 7 - file : file;
  const y = state.flipped ? rank : 7 - rank;
  return { x: x + 0.5, y: y + 0.5 };
}

/* ------------------------------------------------------------------ */
/* Board rendering                                                    */
/* ------------------------------------------------------------------ */

function buildBoard() {
  for (let i = 0; i < 64; i++) {
    const square = document.createElement('button');
    square.type = 'button';
    square.tabIndex = i === 52 ? 0 : -1;
    square.className = 'square';
    square.addEventListener('focus', () => {
      squares.forEach((cell) => { cell.tabIndex = cell === square ? 0 : -1; });
    });
    square.addEventListener('keydown', onBoardKeydown);
    square.addEventListener('click', onSquareClick);
    boardEl.appendChild(square);
    squares.push(square);
  }
}

function renderBoard() {
  pieceDrag.sync();
  syncEvalOrientation();
  const before = snapshotPieces(boardEl);
  const motionIntent = boardMotionIntent;
  boardMotionIntent = null;
  const fen = state.game.fen();
  const forward = motionIntent?.direction === 'forward';
  const backward = motionIntent?.direction === 'backward';
  const motionMove = motionIntent?.move || null;
  if (lastBoardState && (lastBoardState.flipped !== state.flipped || (lastBoardState.fen !== fen && !motionMove))) {
    boardEl.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
  }

  const pieceMap = new Map();
  for (const row of state.game.board()) {
    for (const piece of row) {
      if (piece) pieceMap.set(piece.square, piece);
    }
  }

  const last = state.moves[state.ply - 1];
  const checkedKing = state.game.isCheck() ? findKing(state.game, state.game.turn()) : null;

  squares.forEach((square, index) => {
    const name = squareName(index);
    const file = name.charCodeAt(0) - 97;
    const rank = Number(name[1]) - 1;
    const isDark = (file + rank) % 2 === 0;

    square.dataset.square = name;
    const moving = square.querySelector('.piece')?.getAnimations().some(animation => animation.playState === 'running');
    square.className = `square ${isDark ? 'dark' : 'light'}${moving ? ' is-moving' : ''}${pieceDrag.active?.from === name ? ' is-drag-origin' : ''}`;

    if (state.selected === name) square.classList.add('selected');
    if (last && (last.from === name || last.to === name)) square.classList.add('last');
    if (checkedKing === name) square.classList.add('check');

    const target = state.legalTargets.find((move) => move.to === name);
    if (target) square.classList.add(target.captured ? 'capture' : 'legal');

    square.querySelectorAll('.coord').forEach(label => label.remove());

    const piece = pieceMap.get(name);
    const pieceName = piece ? `${piece.color === 'w' ? 'White' : 'Black'} ${{ k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' }[piece.type]}` : 'empty';
    square.setAttribute('aria-label', `${name}, ${pieceName}${target ? ', legal destination' : ''}${checkedKing === name ? ', in check' : ''}`);
    square.setAttribute('aria-pressed', String(state.selected === name));
    square.setAttribute('aria-disabled', String(!interactionAllowed() || state.game.isGameOver()));
    const existing = square.querySelector('.piece:not(.piece-captured)');
    if (existing && existing.dataset.piece !== (piece ? `${piece.color}${piece.type}` : null)) {
      existing.getAnimations().forEach(animation => animation.cancel());
      existing.remove();
      square.classList.remove('is-moving');
    }
    if (piece && !square.querySelector('.piece:not(.piece-captured)')) square.appendChild(pieceGraphic(piece));

    const row = Math.floor(index / 8);
    const col = index % 8;
    if (row === 7) {
      const label = document.createElement('span');
      label.className = 'coord file';
      label.textContent = name[0];
      square.appendChild(label);
    }
    if (col === 0) {
      const label = document.createElement('span');
      label.className = 'coord rank';
      label.textContent = name[1];
      square.appendChild(label);
    }

    square.draggable = false;
    square.dataset.movable = String(canDragFrom(name) && !state.game.isGameOver());
  });
  if (motionMove) {
    const from = forward ? motionMove.from : motionMove.to;
    const to = forward ? motionMove.to : motionMove.from;
    const moving = before.get(from);
    const destination = squareEl(to).querySelector('.piece:not(.piece-captured)');
    if (moving && destination && destination.dataset.piece[0] === moving.identity[0]) {
      if (forward) {
        const enPassant = moving.identity[1] === 'p' && from[0] !== to[0] && !before.has(to);
        const capturedSquare = enPassant ? `${to[0]}${from[1]}` : to;
        const captured = before.get(capturedSquare);
        if (captured && captured.identity[0] !== moving.identity[0]) fadeCapture(boardEl, captured, capturedSquare);
      }
      animatePiece(destination, dragOrigin?.from === from && dragOrigin?.to === to ? dragOrigin.rect : moving.rect);
      if (backward) {
        const replay = new Chess(state.game.fen());
        try {
          const undone = replay.move({ from: motionMove.from, to: motionMove.to, promotion: motionMove.promotion });
          if (undone.captured) {
            const restoredName = undone.flags.includes('e')
              ? `${motionMove.to[0]}${motionMove.from[1]}`
              : motionMove.to;
            const restoredSquare = squareEl(restoredName);
            if (!restoredSquare.querySelector('.piece:not(.piece-captured)')) {
              const restored = pieceGraphic({ type: undone.captured, color: moving.identity[0] === 'w' ? 'b' : 'w' });
              restored.classList.add('piece-restored');
              restoredSquare.appendChild(restored);
              restored.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' });
            }
          }
        } catch {
          /* The board remains correct even if an imported history edge is unusual. */
        }
      }
      if (moving.identity[1] === 'k' && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2) {
        const kingDestination = forward ? motionMove.to : motionMove.from;
        const kingSide = kingDestination[0] === 'g' || motionMove.to[0] === 'g';
        const rookFrom = `${forward ? (kingSide ? 'h' : 'a') : (kingSide ? 'f' : 'd')}${kingDestination[1]}`;
        const rookTo = `${forward ? (kingSide ? 'f' : 'd') : (kingSide ? 'h' : 'a')}${kingDestination[1]}`;
        const rook = squareEl(rookTo).querySelector('.piece:not(.piece-captured)');
        const oldRook = before.get(rookFrom);
        if (rook && oldRook) animatePiece(rook, oldRook.rect);
      }
    }
  }
  lastBoardState = { fen, flipped: state.flipped, ply: state.ply, move: last ? { ...last } : null };
  renderPlayers();
}

function renderPlayers() {
  const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const material = { w: 0, b: 0 };
  for (const row of state.game.board()) {
    for (const piece of row) if (piece) material[piece.color] += values[piece.type];
  }
  for (const [id, color] of [['topPlayer', state.flipped ? 'w' : 'b'], ['bottomPlayer', state.flipped ? 'b' : 'w']]) {
    const rail = $(`#${id}`);
    const name = color === 'w' ? 'White' : 'Black';
    const bottom = id === 'bottomPlayer';
    if (rail.dataset.color !== color) rail.querySelector('.player-avatar').replaceChildren(pieceGraphic({ type: 'k', color }));
    rail.dataset.color = color;
    rail.dataset.turn = String(!state.game.isGameOver() && state.game.turn() === color);
    rail.querySelector('.player-name').textContent = name;
    let caption = bottom ? 'Bottom side' : 'Top side';
    if (state.mode === 'coach') caption = bottom ? 'Your side · coaching' : 'Opponent';
    if (state.mode === 'play') caption = color === state.userColor ? 'You' : 'Computer';
    if (state.mode === 'puzzle') caption = bottom ? 'Find the best move' : 'Opponent';
    rail.querySelector('.player-caption').textContent = caption;
    const advantage = material[color] - material[color === 'w' ? 'b' : 'w'];
    const advantageEl = rail.querySelector('.player-material');
    advantageEl.textContent = advantage > 0 ? `+${advantage}` : '';
    advantageEl.title = `Material points: White ${material.w}, Black ${material.b}. Pawns 1, knights and bishops 3, rooks 5, queens 9.`;
    advantageEl.setAttribute('aria-label', `${name} material advantage: ${Math.max(0, advantage)} points`);
  }
}

function pieceGraphic(piece) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.classList.add('piece', piece.color);
  svg.dataset.piece = `${piece.color}${piece.type}`;
  svg.setAttribute('viewBox', '0 0 45 45');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `assets/pieces.svg#${piece.type}`);
  svg.appendChild(use);
  return svg;
}

function onBoardKeydown(event) {
  const index = squares.indexOf(event.currentTarget);
  const row = Math.floor(index / 8);
  const col = index % 8;
  const next = {
    ArrowLeft: row * 8 + Math.max(0, col - 1),
    ArrowRight: row * 8 + Math.min(7, col + 1),
    ArrowUp: Math.max(0, row - 1) * 8 + col,
    ArrowDown: Math.min(7, row + 1) * 8 + col,
    Home: event.ctrlKey ? 0 : row * 8,
    End: event.ctrlKey ? 63 : row * 8 + 7,
  }[event.key];
  if (next !== undefined) {
    event.preventDefault();
    event.stopPropagation();
    squares[next].focus({ preventScroll: true });
  } else if (event.key === 'Escape') {
    event.preventDefault();
    clearSelection();
  }
}

function findKing(game, color) {
  for (const row of game.board()) {
    for (const piece of row) {
      if (piece && piece.type === 'k' && piece.color === color) return piece.square;
    }
  }
  return null;
}

function clearSelection() {
  state.selected = null;
  state.legalTargets = [];
  renderBoard();
}

/* ------------------------------------------------------------------ */
/* Interaction                                                        */
/* ------------------------------------------------------------------ */

function interactionAllowed() {
  if (state.mode === 'puzzle') {
    return puzzleState.userTurn && !puzzleState.solved && !puzzleState.busy;
  }
  if (state.mode === 'play') {
    return (
      state.game.turn() === state.userColor &&
      !state.engineThinking &&
      state.ply === state.moves.length &&
      !state.game.isGameOver()
    );
  }
  return true;
}

function canDragFrom(name) {
  const piece = state.game.get(name);
  if (!piece) return false;
  if (piece.color !== state.game.turn()) return false;
  return interactionAllowed();
}

function onSquareClick(event) {
  activate(event.currentTarget.dataset.square);
}

function activate(name) {
  if (!interactionAllowed() || state.game.isGameOver()) {
    clearSelection();
    return;
  }

  const piece = state.game.get(name);

  if (state.selected) {
    if (name === state.selected) {
      clearSelection();
      return;
    }
    if (state.legalTargets.some((move) => move.to === name)) {
      userMove(state.selected, name);
      return;
    }
  }

  if (piece && piece.color === state.game.turn()) {
    state.selected = name;
    state.legalTargets = state.game.moves({ square: name, verbose: true });
    renderBoard();
  } else {
    clearSelection();
  }
}

/* ------------------------------------------------------------------ */
/* Making moves                                                       */
/* ------------------------------------------------------------------ */

function userMove(from, to, promotion) {
  if (!interactionAllowed()) return false;

  const candidates = state.game
    .moves({ square: from, verbose: true })
    .filter((move) => move.to === to && (!promotion || move.promotion === promotion));

  if (!candidates.length) {
    clearSelection();
    return false;
  }

  if (!promotion && candidates.some((move) => move.promotion)) {
    openPromotion(from, to);
    return true;
  }

  const move = { from, to };
  if (promotion) move.promotion = promotion;

  if (state.mode === 'puzzle') return puzzleUserMove(move);
  if (state.mode === 'play' && state.game.turn() !== state.userColor) return false;

  return commitMove(move);
}

function commitMove(move) {
  if (reviewState.running || reviewState.results) {
    const wasRunning = reviewState.running;
    invalidateReview();
    if (wasRunning) engine.stop();
  }
  const beforeFen = state.game.fen();
  const beforeBest = state.bestUci;

  let applied;
  try {
    applied = state.game.move({ from: move.from, to: move.to, promotion: move.promotion });
  } catch (error) {
    console.warn('Illegal move rejected', move, error);
    return false;
  }

  if (state.ply < state.moves.length) state.moves.length = state.ply;
  state.moves.push({ from: applied.from, to: applied.to, promotion: applied.promotion });
  state.ply = state.moves.length;
  state.selected = null;
  state.legalTargets = [];
  coachState.lastMove = {
    beforeFen,
    beforeBest,
    playedUci: applied.from + applied.to + (applied.promotion || ''),
    san: applied.san,
    mover: applied.color,
  };
  coachState.verdict = null;
  boardMotionIntent = { direction: 'forward', move: { from: applied.from, to: applied.to, promotion: applied.promotion } };
  onPositionChanged();
  return true;
}

function onPositionChanged() {
  // Invalidate before the debounced replacement search, not 180ms later.
  state.analysisToken += 1;
  state.analysisBusy = false;
  clearTimeout(state.analysisTimer);
  engine.stop();
  state.bestUci = null;
  state.arrowUci = null;
  clearArrows();
  clearLines();
  resetEvalBar();
  renderBoard();
  updateStatus();
  updateMoveList();
  updateFen();

  if (state.mode === 'puzzle') {
    puzzleAfterMove();
    return;
  }
  if (state.mode === 'play') {
    updatePlayUI();
    maybeEngineMove();
    return;
  }
  if (state.mode === 'coach') updateCoachThinking();
  scheduleAnalysis();
}

/* ------------------------------------------------------------------ */
/* Promotion overlay                                                  */
/* ------------------------------------------------------------------ */

let promotionReturnFocus = null;
const promotionBackground = () => document.querySelectorAll('.topbar, .sidebar, .board-meta, .nav-card, #boardHelp, #board');

function openPromotion(from, to) {
  promotionReturnFocus = document.activeElement;
  state.pendingPromotion = { from, to };
  const color = state.game.turn();
  const choices = $('#promoChoices');
  choices.innerHTML = '';

  for (const type of ['q', 'r', 'b', 'n']) {
    const button = document.createElement('button');
    button.className = `promo-piece ${color}`;
    button.appendChild(pieceGraphic({ type, color }));
    button.title = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[type];
    button.setAttribute('aria-label', `Promote to ${button.title.toLowerCase()}`);
    button.addEventListener('click', () => {
      const pending = state.pendingPromotion;
      closePromotion();
      if (pending) userMove(pending.from, pending.to, type);
    });
    choices.appendChild(button);
  }

  $('#promotion').classList.remove('hidden');
  document.body.classList.add('modal-open');
  promotionBackground().forEach((element) => { element.inert = true; });
  choices.firstElementChild.focus({ preventScroll: true });
}

function closePromotion() {
  state.pendingPromotion = null;
  $('#promotion').classList.add('hidden');
  document.body.classList.remove('modal-open');
  promotionBackground().forEach((element) => { element.inert = false; });
  promotionReturnFocus?.focus({ preventScroll: true });
}

/* ------------------------------------------------------------------ */
/* History navigation                                                 */
/* ------------------------------------------------------------------ */

function rebuild() {
  const game = new Chess(state.startFen);
  for (let i = 0; i < state.ply; i++) {
    const move = state.moves[i];
    try {
      game.move({ from: move.from, to: move.to, promotion: move.promotion });
    } catch (error) {
      console.warn('Could not replay move', i, move, error);
      break;
    }
  }
  state.game = game;
}

function goToPly(target) {
  if (state.mode === 'puzzle') return;
  if (reviewState.running) {
    invalidateReview();
    engine.stop();
  }
  const previousPly = state.ply;
  const ply = Math.max(0, Math.min(state.moves.length, target));
  if (ply === state.ply) return;

  state.ply = ply;
  boardMotionIntent = Math.abs(ply - previousPly) === 1
    ? { direction: ply > previousPly ? 'forward' : 'backward', move: state.moves[ply > previousPly ? ply - 1 : ply] }
    : null;
  rebuild();
  state.selected = null;
  state.legalTargets = [];
  state.analysisToken += 1;
  state.playToken += 1;
  state.engineThinking = false;
  state.bestUci = null;
  engine.stop();
  if (state.engineReady) setEngineStatus('ready', 'ok');
  state.arrowUci = null;
  clearArrows();
  clearLines();
  resetEvalBar();

  renderBoard();
  updateStatus();
  updateMoveList();
  updateFen();

  if (state.mode === 'coach') updateCoachThinking();
  if (state.mode === 'analyze' || state.mode === 'coach') scheduleAnalysis();
  if (state.mode === 'play') { updatePlayUI(); maybeEngineMove(); }
}

function computeSanList() {
  const game = new Chess(state.startFen);
  const result = [];
  for (const move of state.moves) {
    try {
      const applied = game.move({ from: move.from, to: move.to, promotion: move.promotion });
      result.push(applied.san);
    } catch {
      result.push('?');
    }
  }
  return result;
}

function updateMoveList() {
  const sans = computeSanList();
  const list = $('#moveList');
  list.innerHTML = '';
  $('#movesEmpty').classList.toggle('hidden', sans.length > 0);
  $('#moveCount').textContent = sans.length ? `${state.ply} / ${sans.length}` : '';
  $('#moveCount').title = 'Position in move history';
  list.classList.toggle('is-empty', sans.length === 0);

  const start = document.createElement('li');
  start.className = `move-start${state.ply === 0 ? ' current' : ''}`;
  const startButton = document.createElement('button');
  startButton.dataset.ply = '0';
  startButton.textContent = 'Starting position';
  if (state.ply === 0) startButton.setAttribute('aria-current', 'step');
  start.appendChild(startButton);
  list.appendChild(start);

  for (let i = 0; i < sans.length; i += 2) {
    const row = document.createElement('li');
    row.className = 'move-row';

    const number = document.createElement('span');
    number.className = 'move-num';
    number.textContent = `${i / 2 + 1}.`;
    row.appendChild(number);

    for (let j = i; j < Math.min(i + 2, sans.length); j++) {
      const button = document.createElement('button');
      button.className = `move-san${state.ply === j + 1 ? ' current' : ''}`;
      button.dataset.ply = String(j + 1);
      button.textContent = sans[j];
      const review = reviewState.results?.[j];
      if (review) {
        button.classList.add(`review-${review.key}`);
        button.dataset.reviewKey = review.key;
        button.title = `${review.label}. ${review.reason}`;
        button.setAttribute('aria-label', `${sans[j]}, ${review.label}`);
        const grade = document.createElement('span');
        grade.className = 'move-grade';
        grade.setAttribute('aria-hidden', 'true');
        grade.textContent = REVIEW_MARKS[review.key] || review.icon;
        button.appendChild(grade);
      }
      if (state.ply === j + 1) button.setAttribute('aria-current', 'step');
      row.appendChild(button);
    }

    list.appendChild(row);
  }

  const current = list.querySelector('.current');
  // Scroll only the move list. scrollIntoView also scrolls the page, pulling
  // the board out of view after every move on a phone.
  if (current) {
    const itemBounds = current.getBoundingClientRect();
    const listBounds = list.getBoundingClientRect();
    if (itemBounds.top < listBounds.top) list.scrollTop += itemBounds.top - listBounds.top;
    else if (itemBounds.bottom > listBounds.bottom) list.scrollTop += itemBounds.bottom - listBounds.bottom;
  }

  const locked = state.mode === 'puzzle';
  $('#firstBtn').disabled = locked || state.ply === 0;
  $('#prevBtn').disabled = locked || state.ply === 0;
  $('#nextBtn').disabled = locked || state.ply === state.moves.length;
  $('#lastBtn').disabled = locked || state.ply === state.moves.length;
  updateReviewUi();
}

/* ------------------------------------------------------------------ */
/* Game review                                                        */
/* ------------------------------------------------------------------ */

let reviewBookPositions = null;

function reviewBookMove(beforeFen, afterFen) {
  const position = fen => fen.split(' ').slice(0, 4).join(' ');
  if (!reviewBookPositions) {
    reviewBookPositions = new Set();
    for (const opening of OPENINGS) {
      const game = new Chess();
      for (const san of opening.moves) {
        const before = position(game.fen());
        game.move(san);
        reviewBookPositions.add(`${before}|${position(game.fen())}`);
      }
    }
  }
  return reviewBookPositions.has(`${position(beforeFen)}|${position(afterFen)}`);
}

function reviewTerminalScore(game) {
  if (game.isCheckmate()) return { cp: 0, mate: game.turn() === 'w' ? -1 : 1 };
  return { cp: 0, mate: null };
}

function reviewScore(score, turn) {
  return score ? whiteScore(score, turn) : null;
}

function reviewGap(lines) {
  if (!lines?.[0]?.score || !lines?.[1]?.score) return 0;
  const value = score => score.type === 'mate' ? (score.value > 0 ? 10000 : -10000) : score.value;
  return Math.max(0, value(lines[0].score) - value(lines[1].score));
}

function reviewReason(review, bestSan) {
  const lead = bestSan ? ` The engine preferred ${bestSan}.` : '';
  if (review.key === 'brilliant') return 'A top engine move sacrifices material, then recovers it or forces mate in the continuation.';
  if (review.key === 'great') return 'The top choice: a decisive move, forced reply, or clear lead over the next candidate.';
  if (review.key === 'best') return 'The engine’s top choice.';
  if (review.key === 'book') return 'A known opening move.';
  if (review.key === 'excellent') return 'Very close to the strongest move.';
  if (review.key === 'good') return 'A sound move with only a small loss.';
  if (review.key === 'inaccuracy') return `A small opportunity was missed.${lead}`;
  if (review.key === 'mistake') return `This gives away a noticeable advantage.${lead}`;
  if (review.key === 'blunder') return `A serious evaluation drop.${lead}`;
  return 'Not enough engine information to grade this move.';
}

function reviewAccuracy(items) {
  const graded = items.filter(item => Number.isFinite(item.chanceLoss));
  if (!graded.length) return null;
  const score = graded.reduce((total, item) => total + Math.max(0, 100 - item.chanceLoss * 1.35), 0);
  return Math.round(score / graded.length);
}

function reviewCountMarkup(color, counts) {
  return REVIEW_CATEGORIES
    .map(([key, label]) => `<button type="button" class="review-count review-${key}" data-review-filter="${key}" data-review-color="${color}" aria-pressed="${reviewState.filter?.key === key && reviewState.filter?.color === color}" aria-label="${counts[key] || 0} ${label} moves for ${color === 'w' ? 'White' : 'Black'}; filter by ${label}"><span>${counts[key] || 0}</span>${label}</button>`)
    .join('');
}

function updateReviewUi() {
  const card = $('#reviewCard');
  const button = $('#reviewBtn');
  if (!card || !button) return;

  button.disabled = !reviewState.running && (!state.engineReady || state.moves.length === 0 || (state.mode === 'play' && !state.game.isGameOver()));
  button.classList.toggle('hidden', state.mode === 'puzzle');
  button.title = state.mode === 'play' && !state.game.isGameOver() ? 'Finish the game or switch to Analyze to review it.' : 'Review the recorded game with Stockfish.';
  button.textContent = reviewState.running ? 'Cancel review' : reviewState.results ? 'Review again' : 'Review game';
  card.classList.toggle('hidden', state.mode === 'puzzle' || (!reviewState.running && !reviewState.results));
  $('#reviewProgress').classList.toggle('hidden', !reviewState.running);

  if (reviewState.running) {
    $('#reviewStatus').textContent = 'Stockfish is checking each move…';
    return;
  }
  if (!reviewState.results) return;

  const items = reviewState.results;
  const focusedFilter = document.activeElement?.matches('#reviewCard [data-review-filter]')
    ? { key: document.activeElement.dataset.reviewFilter, color: document.activeElement.dataset.reviewColor }
    : null;
  const white = items.filter(item => item.color === 'w');
  const black = items.filter(item => item.color === 'b');
  const allCounts = list => list.reduce((counts, item) => { counts[item.key] = (counts[item.key] || 0) + 1; return counts; }, {});
  const whiteAccuracy = reviewAccuracy(white);
  const blackAccuracy = reviewAccuracy(black);
  $('#reviewStatus').textContent = `${items.length} move${items.length === 1 ? '' : 's'} graded`;
  const majorErrors = items.filter(item => ['mistake', 'blunder'].includes(item.key)).length;
  const accuracyText = value => value == null ? '—' : `${value}%`;
  $('#reviewSummary').textContent = `Estimated accuracy · White ${accuracyText(whiteAccuracy)} · Black ${accuracyText(blackAccuracy)} · ${majorErrors} major error${majorErrors === 1 ? '' : 's'}`;
  $('#reviewWhiteAccuracy').textContent = whiteAccuracy == null ? '—' : `${whiteAccuracy}%`;
  $('#reviewBlackAccuracy').textContent = blackAccuracy == null ? '—' : `${blackAccuracy}%`;
  $('#reviewWhiteAccuracy').setAttribute('aria-label', `White estimated accuracy: ${whiteAccuracy ?? 'unavailable'} percent`);
  $('#reviewBlackAccuracy').setAttribute('aria-label', `Black estimated accuracy: ${blackAccuracy ?? 'unavailable'} percent`);
  $('#reviewWhiteCounts').innerHTML = reviewCountMarkup('w', allCounts(white));
  $('#reviewBlackCounts').innerHTML = reviewCountMarkup('b', allCounts(black));
  if (focusedFilter) card.querySelector(`[data-review-filter="${focusedFilter.key}"][data-review-color="${focusedFilter.color}"]`)?.focus({ preventScroll: true });

  const visible = reviewState.filter ? items.filter(item => item.key === reviewState.filter.key && item.color === reviewState.filter.color) : items;
  const list = $('#reviewMoves');
  list.innerHTML = '';
  for (const item of visible) {
    const entry = document.createElement('li');
    entry.className = `review-move review-${item.key}`;
    const moveButton = document.createElement('button');
    moveButton.type = 'button';
    moveButton.dataset.ply = String(item.ply);
    moveButton.className = 'review-move-button';
    moveButton.title = item.reason;
    moveButton.innerHTML = `<span class="review-move-number">${item.number}${item.color === 'w' ? '.' : '…'}</span><strong>${item.san}</strong><span class="review-badge">${item.icon} ${item.label}</span>`;
    if (item.ply === state.ply) moveButton.setAttribute('aria-current', 'step');
    entry.appendChild(moveButton);
    const reason = document.createElement('p');
    reason.className = 'review-move-reason';
    reason.textContent = item.reason;
    entry.appendChild(reason);
    list.appendChild(entry);
  }
  if (!visible.length) {
    const empty = document.createElement('li');
    empty.className = 'muted small';
    empty.textContent = 'No moves in this category.';
    list.appendChild(empty);
  }
}

function invalidateReview() {
  reviewState.token += 1;
  reviewState.running = false;
  reviewState.results = null;
  reviewState.filter = null;
  document.querySelectorAll('#moveList .move-san[data-review-key]').forEach(button => {
    button.classList.remove(`review-${button.dataset.reviewKey}`);
    delete button.dataset.reviewKey;
    button.removeAttribute('title');
    button.removeAttribute('aria-label');
    button.querySelector('.move-grade')?.remove();
  });
  updateReviewUi();
}

async function runGameReview() {
  if (reviewState.running) {
    invalidateReview();
    engine.stop();
    setEngineStatus('stopped');
    scheduleAnalysis();
    return;
  }
  if (!state.engineReady || !state.moves.length) {
    toast('Play or load a game before reviewing it.', 'error');
    return;
  }
  if (state.mode === 'puzzle' || (state.mode === 'play' && !state.game.isGameOver())) return;

  const token = ++reviewState.token;
  const moves = state.moves.map(move => ({ ...move }));
  const startFen = state.startFen;
  const sans = computeSanList();
  const reviewDepth = Math.min(12, Math.max(8, state.depth));
  reviewState.running = true;
  reviewState.results = null;
  reviewState.filter = null;
  state.analysisToken += 1;
  state.analysisBusy = false;
  clearTimeout(state.analysisTimer);
  engine.stop();
  setEngineStatus('reviewing…', 'busy');
  updateMoveList();

  try {
    const results = [];
    const game = new Chess(startFen);
    for (let index = 0; index < moves.length; index += 1) {
      if (token !== reviewState.token) return;
      const move = moves[index];
      const beforeFen = game.fen();
      const beforeTurn = game.turn();
      const moveNumber = Number(beforeFen.split(' ')[5]);
      const beforeGame = new Chess(beforeFen);
      const prefix = moves.slice(0, index).map(item => item.from + item.to + (item.promotion || ''));
      $('#reviewProgressText').textContent = `Reviewing move ${index + 1} of ${moves.length}…`;

      const preResult = await engine.search(beforeFen, {
        depth: reviewDepth,
        movetime: 450,
        multipv: Math.min(2, Math.max(1, beforeGame.moves().length)),
        startFen,
        moves: prefix,
        skill: 20,
        timeoutMs: 5000,
      });
      if (token !== reviewState.token || preResult.cancelled) return;
      if (!preResult.lines[0]?.score) throw new Error('No complete evaluation for review');

      const bestUci = preResult.lines[0]?.pv?.[0] || preResult.best || null;
      const playedUci = move.from + move.to + (move.promotion || '');
      const preEval = reviewScore(preResult.lines[0]?.score, beforeTurn);
      const bestSan = bestUci ? uciToSanAt(beforeFen, bestUci) : '';
      const applied = game.move({ from: move.from, to: move.to, promotion: move.promotion });
      const afterFen = game.fen();
      const afterTurn = game.turn();
      let postResult = null;
      let postEval;
      if (game.isGameOver()) {
        postEval = reviewTerminalScore(game);
      } else {
        postResult = await engine.search(afterFen, {
          depth: reviewDepth,
          movetime: 450,
          multipv: 1,
          startFen,
          moves: moves.slice(0, index + 1).map(item => item.from + item.to + (item.promotion || '')),
          skill: 20,
          timeoutMs: 5000,
        });
        if (token !== reviewState.token || postResult.cancelled) return;
        if (!postResult.lines[0]?.score) throw new Error('No complete reply evaluation for review');
        postEval = reviewScore(postResult.lines[0]?.score, afterTurn);
      }

      // Compare candidates from the same search when possible.
      const playedLine = preResult.lines.find(line => line.pv[0] === playedUci);
      if (playedLine && !game.isGameOver()) postEval = reviewScore(playedLine.score, beforeTurn);

      const sacrifice = bestUci === playedUci && reviewSacrifice(beforeFen, playedUci, postResult?.lines[0]?.pv);
      const postForMover = postEval?.mate != null ? postEval.mate * (beforeTurn === 'w' ? 1 : -1) : null;
      const forcedMate = postForMover != null && postForMover > 0;
      const isBook = reviewBookMove(beforeFen, afterFen);
      const moverSign = beforeTurn === 'w' ? 1 : -1;
      const preForMover = preEval?.mate != null ? Math.sign(preEval.mate) * 10000 * moverSign : (preEval?.cp || 0) * moverSign;
      const evaluatedPostForMover = postEval?.mate != null ? Math.sign(postEval.mate) * 10000 * moverSign : (postEval?.cp || 0) * moverSign;
      const verifiedSacrifice = sacrifice && (evaluatedPostForMover >= 120 || evaluatedPostForMover - preForMover >= 100);
      const review = classifyReviewMove({
        preEval,
        postEval,
        mover: beforeTurn,
        playedUci,
        bestUci,
        onlyMove: beforeGame.moves().length === 1,
        forcedMate,
        isSacrifice: verifiedSacrifice,
        bestGap: reviewGap(preResult.lines),
        isBook,
      });
      review.reason = reviewReason(review, bestSan);
      review.san = sans[index] || applied.san;
      review.ply = index + 1;
      review.number = moveNumber;
      review.color = beforeTurn;
      review.bestSan = bestSan;
      results.push(review);
    }
    if (token !== reviewState.token) return;
    reviewState.results = results;
    reviewState.running = false;
    updateMoveList();
    setEngineStatus('ready', 'ok');
    toast(`Review complete: ${results.length} moves graded`);
    scheduleAnalysis();
  } catch (error) {
    if (token !== reviewState.token) return;
    console.error(error);
    reviewState.running = false;
    setEngineStatus('review failed', 'err');
    updateReviewUi();
    toast('Game review could not be completed.', 'error');
  }
}

/* ------------------------------------------------------------------ */
/* Status / eval                                                      */
/* ------------------------------------------------------------------ */

function updateStatus() {
  const game = state.game;
  let text;
  let kind = '';

  if (game.isCheckmate()) {
    text = `Checkmate — ${game.turn() === 'w' ? 'Black' : 'White'} wins`;
    kind = 'over';
  } else if (game.isStalemate()) {
    text = 'Stalemate — draw';
    kind = 'over';
  } else if (game.isInsufficientMaterial()) {
    text = 'Draw — insufficient material';
    kind = 'over';
  } else if (game.isThreefoldRepetition()) {
    text = 'Draw — threefold repetition';
    kind = 'over';
  } else if (game.isDraw()) {
    text = 'Draw — 50-move rule';
    kind = 'over';
  } else {
    text = `${game.turn() === 'w' ? 'White' : 'Black'} to move`;
    if (game.isCheck()) text += ' — check!';
    if (game.isCheck()) kind = 'check';
  }

  const status = $('#status');
  status.textContent = text;
  status.className = `status ${kind}`;
}

function whiteScore(score, turn) {
  if (!score) return { cp: 0, mate: null };
  const sign = turn === 'w' ? 1 : -1;
  if (score.type === 'mate') return { cp: 0, mate: score.value * sign };
  return { cp: score.value * sign, mate: null };
}

function formatScore(score) {
  if (score.mate != null) return score.mate > 0 ? `#${score.mate}` : `#-${Math.abs(score.mate)}`;
  const pawns = score.cp / 100;
  return `${pawns >= 0 ? '+' : ''}${pawns.toFixed(2)}`;
}

function syncEvalOrientation() {
  const bar = $('#evalbar');
  if (bar) bar.classList.toggle('flipped', state.flipped);
}

function setEvalBar(score) {
  syncEvalOrientation();
  const view = evaluationBarState(score);
  const bar = $('#evalbar');
  bar.dataset.state = 'ready';
  bar.title = `${view.description}. Estimated White chances: ${view.percent.toFixed(1)}%. Positive scores favor White; negative scores favor Black.`;
  bar.setAttribute('aria-label', bar.title);
  $('#evalFill').style.height = `${view.percent.toFixed(1)}%`;
  $('#evalText').textContent = view.label;
  $('#evalText').title = view.description;
}

function resetEvalBar() {
  syncEvalOrientation();
  $('#evalFill').style.height = '50%';
  $('#evalbar').dataset.state = 'pending';
  $('#evalbar').title = 'Evaluation unavailable. Analyze this position to see the assessment.';
  $('#evalbar').setAttribute('aria-label', $('#evalbar').title);
  $('#evalText').textContent = '—';
  $('#evalText').title = 'Evaluation unavailable';
}

/* ------------------------------------------------------------------ */
/* Engine analysis                                                    */
/* ------------------------------------------------------------------ */

function setEngineStatus(text, kind = '') {
  const status = $('#engineStatus');
  if (status) status.textContent = text;
  const dot = $('#engineDot');
  if (dot) dot.className = `dot ${kind}`;
  const busy = kind === 'busy' || text === 'loading…';
  $('#engineCard').setAttribute('aria-busy', String(busy));
  $('#engineCard').dataset.state = kind === 'err' ? 'error' : busy ? 'loading' : 'ready';
}

function scheduleAnalysis() {
  if (reviewState.running) return;
  if (!state.engineReady) return;
  if (state.mode !== 'analyze' && state.mode !== 'coach') return;
  if (state.mode === 'analyze' && !state.autoAnalyze) return;
  clearTimeout(state.analysisTimer);
  state.analysisTimer = setTimeout(() => runAnalysis(), 180);
}

function searchHistory() {
  return {
    startFen: state.startFen,
    moves: state.moves.slice(0, state.ply).map(move => move.from + move.to + (move.promotion || '')),
  };
}

async function runAnalysis(force = false) {
  if (reviewState.running) invalidateReview();
  clearTimeout(state.analysisTimer);
  if (!state.engineReady) {
    toast('Engine is still loading…', 'error');
    return;
  }
  if (!force && !state.autoAnalyze && state.mode !== 'coach') return;
  if (state.mode === 'play' && state.engineThinking) return;

  if (state.game.isGameOver()) {
    engine.stop();
    setEvalBar(state.game.isCheckmate() ? { winner: state.game.turn() === 'w' ? 'b' : 'w' } : { cp: 0 });
    setEngineStatus('ready', 'ok');
    if (state.mode === 'coach') updateCoach();
    return;
  }

  const token = ++state.analysisToken;
  const fen = state.game.fen();
  state.analysisBusy = true;
  resetAnalysisView();
  analysisView.fen = fen;
  setEngineStatus('analyzing…', 'busy');

  try {
    const result = await engine.search(fen, {
      depth: state.depth,
      movetime: state.depth >= 18 ? 20000 : null,
      multipv: Math.min(ANALYSIS_CANDIDATES, state.game.moves().length),
      ...searchHistory(),
      skill: 20,
      onUpdate: (update) => {
        if (token !== state.analysisToken || state.game.fen() !== fen) return;
        // Throttle redraws; searches emit info lines very quickly.
        if (performance.now() - analysisView.lastRender < RENDER_INTERVAL_MS) return;
        handleAnalysisUpdate(update.lines, fen);
      },
    });

    if (token !== state.analysisToken || state.game.fen() !== fen || result.cancelled) return;
    const finalLines = selectAnalysisSet(result.lines);
    const depth = finalLines[0]?.depth || state.depth;
    analysisView.set = finalLines;
    analysisView.depth = depth;
    analysisView.lastRender = performance.now();
    state.bestUci = finalLines[0]?.pv?.[0] ?? result.best;
    renderLines(finalLines, fen, depth);
    updateBestArrow(state.bestUci, fen);
    cacheEvaluation(fen, finalLines[0], state.bestUci, finalLines);
    setEngineStatus('ready', 'ok');
    if (state.mode === 'coach') updateCoach();
  } catch (error) {
    console.error(error);
    if (token === state.analysisToken) setEngineStatus('analysis failed', 'err');
  } finally {
    if (token === state.analysisToken) state.analysisBusy = false;
  }
}

/* ------------------------------------------------------------------ */
/* Analysis stability                                                 */
/* ------------------------------------------------------------------ */

function resetAnalysisView() {
  analysisView.set = [];
  analysisView.fen = null;
  analysisView.depth = 0;
  analysisView.bestCandidate = null;
  analysisView.bestStreak = 0;
  analysisView.candidateDepth = 0;
  analysisView.lastRender = 0;
}

// Defensively group cached/returned snapshots by depth. The engine publishes
// complete iterations; positions with fewer legal moves need fewer slots.
function selectAnalysisSet(lines) {
  const byDepth = new Map();

  for (const line of lines) {
    if (!line?.pv?.length) continue;
    let group = byDepth.get(line.depth);
    if (!group) {
      group = new Map();
      byDepth.set(line.depth, group);
    }
    group.set(line.multipv, line);
  }

  if (!byDepth.size) return [];

  const depths = [...byDepth.keys()].sort((a, b) => b - a);
  for (const depth of depths) {
    const group = [...byDepth.get(depth).values()].sort((a, b) => a.multipv - b.multipv);
    if (group.length >= ANALYSIS_CANDIDATES) return group.slice(0, ANALYSIS_CANDIDATES);
  }

  return [...byDepth.get(depths[0]).values()]
    .sort((a, b) => a.multipv - b.multipv)
    .slice(0, ANALYSIS_CANDIDATES);
}

function handleAnalysisUpdate(lines, fen) {
  const candidate = selectAnalysisSet(lines);
  if (!candidate.length) return;
  if (candidate[0].depth < analysisView.depth) return;

  const newBest = candidate[0].pv[0];
  const shown = analysisView.set;

  if (!shown.length || analysisView.fen !== fen) {
    commitAnalysisView(candidate, fen);
    return;
  }

  const prevBest = shown[0]?.pv?.[0];
  if (newBest === prevBest) {
    analysisView.bestCandidate = null;
    analysisView.bestStreak = 0;
    commitAnalysisView(candidate, fen);
    return;
  }

  // A different #1 move: only switch when it is clearly better, or when it
  // stays on top for two consecutive complete depths.
  const probs = new Map(candidate.map((line) => [line.pv[0], winChancePercent(line.score)]));
  const newProb = probs.get(newBest) ?? winChancePercent(candidate[0].score);
  const prevProb = probs.get(prevBest) ?? winChancePercent(shown[0].score);

  if (newProb - prevProb >= HYSTERESIS_PP) {
    analysisView.bestCandidate = null;
    analysisView.bestStreak = 0;
    commitAnalysisView(candidate, fen);
    return;
  }

  if (analysisView.bestCandidate !== newBest) analysisView.bestStreak = 0;
  if (analysisView.bestCandidate !== newBest || candidate[0].depth > analysisView.candidateDepth) analysisView.bestStreak += 1;
  analysisView.bestCandidate = newBest;
  analysisView.candidateDepth = candidate[0].depth;

  if (analysisView.bestStreak >= 2) {
    analysisView.bestCandidate = null;
    analysisView.bestStreak = 0;
    commitAnalysisView(candidate, fen);
  }
}

function commitAnalysisView(lines, fen) {
  analysisView.set = lines;
  analysisView.fen = fen;
  analysisView.depth = lines[0]?.depth || 0;
  analysisView.lastRender = performance.now();
  state.bestUci = lines[0]?.pv?.[0] ?? null;
  renderLines(lines, fen, analysisView.depth);
  updateBestArrow(state.bestUci, fen);
}

function renderLines(lines, fen, depth) {
  const list = $('#lines');
  list.innerHTML = '';

  if (state.mode === 'coach' && !isCoachedTurn()) {
    list.innerHTML = '<li class="muted">Opponent to move. Coach is reviewing your side’s choices.</li>';
    return;
  }

  if (!lines || !lines.length) {
    list.innerHTML = '<li class="muted">No analysis yet</li>';
    return;
  }

  const turn = fen.split(' ')[1] || 'w';
  const shown = lines.slice(0, 3);
  const bestProb = winChancePercent(shown[0].score);

  shown.forEach((line, index) => {
    const item = document.createElement('li');
    item.className = `line${index === 0 ? ' best' : ''}`;

    const prob = winChancePercent(line.score);
    item.style.setProperty('--prob', `${prob.toFixed(1)}%`);
    item.title = `Estimated chance for ${turn === 'w' ? 'White' : 'Black'}: ${prob.toFixed(1)}%`;

    const fill = document.createElement('span');
    fill.className = 'line-fill';

    const body = document.createElement('span');
    body.className = 'line-body';

    const sans = pvToSan(fen, line.pv).slice(0, 10);
    const heading = document.createElement('span');
    heading.className = 'line-heading';
    const label = document.createElement('span');
    label.className = 'line-label';
    label.textContent = index === 0 ? 'Recommended' : `Alternative ${index}`;
    const moveEl = document.createElement('strong');
    moveEl.className = 'line-move';
    moveEl.textContent = sans[0] || '…';
    heading.append(label, moveEl);
    body.appendChild(heading);

    const score = whiteScore(line.score, turn);
    const scoreEl = document.createElement('span');
    scoreEl.className = 'line-score';
    scoreEl.textContent = formatScore(score);
    scoreEl.title = 'Evaluation for White, in pawns';
    if (score.mate != null ? score.mate < 0 : score.cp < 0) scoreEl.classList.add('neg');

    const probEl = document.createElement('span');
    probEl.className = 'line-prob';
    probEl.textContent = `${prob.toFixed(1)}%`;
    probEl.title = 'Win chance for the side to move after this move';

    body.appendChild(scoreEl);
    const metrics = document.createElement('span');
    metrics.className = 'line-metrics';
    const chance = document.createElement('span');
    chance.append(probEl, document.createTextNode(' chance'));
    metrics.appendChild(chance);

    if (index === 0) {
      const tag = document.createElement('span');
      tag.className = 'line-tag';
      tag.textContent = '★';
      tag.title = 'Best move';
      body.appendChild(tag);

      if (shown.length > 1) {
        const lead = Math.max(0, prob - winChancePercent(shown[1].score));
        const leadEl = document.createElement('span');
        leadEl.className = 'line-lead';
        leadEl.textContent = lead < 0.05 ? '±0.0%' : `+${lead.toFixed(1)}%`;
        leadEl.title = 'Lead over the second-best move';
        const gap = document.createElement('span');
        gap.append(leadEl, document.createTextNode(' vs next'));
        metrics.appendChild(gap);
      }
    } else {
      const delta = prob - bestProb;
      const deltaEl = document.createElement('span');
      deltaEl.className = 'line-delta';
      deltaEl.textContent =
        Math.abs(delta) < 0.05 ? '±0.0%' : `−${Math.abs(delta).toFixed(1)}%`;
      deltaEl.title = 'Win chance compared to the best move';
      const gap = document.createElement('span');
      gap.append(deltaEl, document.createTextNode(' vs best'));
      metrics.appendChild(gap);
    }

    const pvEl = document.createElement('span');
    pvEl.className = 'line-pv';
    pvEl.setAttribute('aria-label', `Continuation: ${sans.join(', ')}`);
    sans.forEach((san, moveIndex) => {
      const move = document.createElement('span');
      move.className = 'pv-move';
      move.textContent = san;
      pvEl.append(move, document.createTextNode(moveIndex === sans.length - 1 ? '' : ' '));
    });
    if (!sans.length) pvEl.textContent = '…';

    body.append(pvEl, metrics);
    item.append(fill, body);
    list.appendChild(item);
  });

  setEvalBar(whiteScore(shown[0].score, turn));
  $('#playBestBtn').textContent = `Play ${pvToSan(fen, shown[0].pv)[0] || 'best move'}`;
  const depthEl = $('#engineDepth');
  if (depthEl && depth) depthEl.textContent = `depth ${depth}`;

  const note = $('#linesNote');
  if (note) {
    const side = turn === 'w' ? 'White' : 'Black';
    note.textContent = `Estimated chances for ${side}. Differences show the gap to the best move.`;
  }
}

function pvToSan(fen, pv) {
  const game = new Chess(fen);
  const result = [];
  for (const uci of pv) {
    try {
      const move = game.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      result.push(move.san);
    } catch {
      break;
    }
  }
  return result;
}

function clearLines() {
  resetAnalysisView();
  $('#lines').innerHTML = '<li class="muted">No analysis yet</li>';
  $('#playBestBtn').textContent = 'Play best move';
  const depthEl = $('#engineDepth');
  if (depthEl) depthEl.textContent = '';
}

/* ------------------------------------------------------------------ */
/* Coach                                                              */
/* ------------------------------------------------------------------ */

function cacheEvaluation(fen, line, bestUci, lines = []) {
  if (!line?.score) return;
  if ((coachState.evalCache.get(fen)?.depth || 0) > (line.depth || 0)) return;
  const turn = fen.split(' ')[1] || 'w';
  const white = whiteScore(line.score, turn);
  if (coachState.evalCache.size >= 500 && !coachState.evalCache.has(fen)) {
    coachState.evalCache.delete(coachState.evalCache.keys().next().value);
  }
  coachState.evalCache.set(fen, {
    cp: white.cp,
    mate: white.mate,
    bestUci: bestUci || line.pv?.[0] || null,
    depth: line.depth || 0,
    lines,
  });
}

function coachedColor() {
  return state.flipped ? 'b' : 'w';
}

function isCoachedTurn() {
  return state.game.turn() === coachedColor();
}

function syncCoachSide() {
  const color = coachedColor();
  $('#coachSide').textContent = `Coaching ${color === 'w' ? 'White' : 'Black'} · bottom side`;
  $('#coachSide').dataset.color = color;
  $('#coachPlayBtn').disabled = !isCoachedTurn() || !state.bestUci || state.game.isGameOver();
  if (state.mode === 'coach') $('#playBestBtn').disabled = !isCoachedTurn() || !state.bestUci;
}

function coachReview() {
  if (isCoachedTurn() || state.ply === 0) return null;
  const fen = fenAtPly(state.ply - 1);
  if (fen.split(' ')[1] !== coachedColor()) return null;
  const move = state.moves[state.ply - 1];
  const cached = coachState.evalCache.get(fen);
  return {
    fen, playedUci: move.from + move.to + (move.promotion || ''),
    san: uciToSanAt(fen, move.from + move.to + (move.promotion || '')),
    lines: cached?.lines || [], depth: cached?.depth || 0,
    opening: findOpening(computeSanList().slice(0, state.ply - 1), state.startFen),
    verdict: coachState.verdict,
  };
}

function fenAtPly(ply) {
  const game = new Chess(state.startFen);
  for (let i = 0; i < ply; i++) {
    const move = state.moves[i];
    try {
      game.move({ from: move.from, to: move.to, promotion: move.promotion });
    } catch {
      break;
    }
  }
  return game.fen();
}

function uciToSanAt(fen, uci) {
  if (!uci) return null;
  const game = new Chess(fen);
  try {
    const move = game.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length > 4 ? uci[4] : undefined,
    });
    return move?.san || null;
  } catch {
    return null;
  }
}

function computeCoachVerdict(opening, sans) {
  coachState.verdict = null;
  const last = coachState.lastMove;
  if (!last || state.ply === 0) return;
  if (last.mover !== coachedColor()) return;

  const played = state.moves[state.ply - 1];
  if (!played) return;
  const playedUci = played.from + played.to + (played.promotion || '');
  if (playedUci !== last.playedUci) return;
  if (last.beforeFen !== fenAtPly(state.ply - 1)) return;

  const preEval = coachState.evalCache.get(last.beforeFen);
  const postEval = coachState.evalCache.get(state.game.fen());
  if (!preEval || !postEval) return;

  const bestUci = preEval.bestUci || last.beforeBest || null;
  // Prefer a comparison from one search and one depth when the played move
  // was in MultiPV; otherwise avoid grading against an under-searched reply.
  const playedLine = preEval.lines.find(line => line.pv?.[0] === playedUci);
  if (!playedLine && postEval.depth < Math.max(6, preEval.depth - 2)) return;
  const verdict = classifyMove({
    preEval,
    postEval: playedLine ? whiteScore(playedLine.score, last.mover) : postEval,
    mover: last.mover,
    playedUci,
    bestUci,
  });

  if (
    opening &&
    opening.moves.length === sans.length &&
    verdict.key !== 'mistake' &&
    verdict.key !== 'blunder'
  ) {
    verdict.key = 'book';
    verdict.label = 'Book move';
    verdict.icon = '📖';
  }

  coachState.verdict = {
    ...verdict,
    playedSan: last.san,
    bestSan: uciToSanAt(last.beforeFen, bestUci),
  };
}

function renderCoach(explanation) {
  syncCoachSide();
  const person = explanation.persona || PERSONAS[coachState.persona];
  const avatar = $('#coachAvatar');
  avatar.className = `avatar ${person.id}`;
  avatar.textContent = person.emoji;
  $('#coachName').textContent = person.name;
  $('#coachTagline').textContent = person.tagline;

  $('#coachSpeech').textContent = explanation.headline;

  const blocks = $('#coachBlocks');
  const disclosures = new Map([...blocks.querySelectorAll('details')].map((item) => [item.dataset.title, item.open]));
  blocks.innerHTML = '';
  const lessonBlocks = [...(explanation.blocks || [])];
  const mainIdea = lessonBlocks.findIndex((block) => block.title.startsWith('Why ') && !block.comparison);
  if (mainIdea > 0) lessonBlocks.unshift(lessonBlocks.splice(mainIdea, 1)[0]);
  for (const block of lessonBlocks) {
    const collapsible = block.collapsible || block.title === 'Read the position first' || block.title === 'Position' || block.title === 'Loose pieces';
    const item = document.createElement(collapsible ? 'details' : 'div');
    item.className = 'coach-block';
    item.dataset.title = block.title;
    item.dataset.lessonSection = block.comparison ? 'compare' : 'idea';

    const body = document.createElement('div');
    const title = document.createElement(collapsible ? 'summary' : 'p');
    title.className = 'cb-title';
    title.textContent = block.title;
    const text = document.createElement('p');
    text.className = 'cb-text';
    text.textContent = block.text;
    body.append(title, text);
    if (block.items?.length) {
      const list = document.createElement('ul');
      list.className = 'coach-points';
      for (const point of block.items) {
        const li = document.createElement('li');
        li.textContent = point;
        list.appendChild(li);
      }
      if (block.title === 'Plan') {
        const followup = document.createElement('details');
        followup.className = 'coach-followup';
        followup.dataset.title = 'Your next steps';
        followup.open = disclosures.get('Your next steps') ?? false;
        const summary = document.createElement('summary');
        summary.textContent = 'Your next steps';
        followup.append(summary, list);
        body.appendChild(followup);
      } else body.appendChild(list);
    }

    if (collapsible) {
      item.append(title, text, ...body.querySelectorAll('.coach-points'));
      if (block.comparison) {
        item.classList.add('coach-comparison');
        item.setAttribute('name', 'coach-comparisons');
      }
      item.open = disclosures.get(block.title) ?? (block.comparison && blocks.querySelectorAll('.coach-comparison').length === 0);
    } else item.append(body);
    blocks.appendChild(item);
  }

  document.querySelectorAll('.coach-chip').forEach((button) => {
    button.classList.toggle('active', button.dataset.coach === person.id);
    button.setAttribute('aria-pressed', String(button.dataset.coach === person.id));
  });

  const playBtn = $('#coachPlayBtn');
  if (playBtn) {
    playBtn.disabled = !state.bestUci || !isCoachedTurn() || state.game.isGameOver();
    playBtn.textContent = !playBtn.disabled ? `Play ${uciToSanAt(state.game.fen(), state.bestUci)}` : 'Play move';
  }

  const lessonKey = JSON.stringify([explanation.studyFen || state.game.fen(), coachedColor(), explanation.variations?.map((line) => line.steps.map((step) => step.uci))]);
  if (coachState.lessonKey !== lessonKey) {
    coachState.variation = 0;
    coachState.step = 0;
    $('#coachQuestion').open = false;
  }
  coachState.lessonKey = lessonKey;
  coachState.lesson = explanation.variations?.length ? { fen: explanation.studyFen || state.game.fen(), variations: explanation.variations } : null;
  $('#coachStudyTitle').textContent = explanation.waiting ? 'Review your decision' : 'Follow the continuation';
  renderCoachStudy();
  $('#coachQuestion').classList.toggle('hidden', !explanation.question);
  $('#coachQuestionText').textContent = explanation.question?.question || '';
  $('#coachQuestionAnswer').textContent = explanation.question?.answer || '';
  syncLessonView();
}

function syncLessonView() {
  const count = $('#coachBlocks').querySelectorAll('.coach-comparison').length;
  const unavailable = (coachState.view === 'compare' && !count) || (coachState.view === 'explore' && !coachState.lesson);
  const view = unavailable ? 'idea' : coachState.view;
  $('#coachCard').dataset.view = view;
  document.querySelectorAll('[data-lesson-view]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.lessonView === view));
    if (button.dataset.lessonView === 'compare') {
      button.querySelector('span').textContent = count;
      button.disabled = count === 0;
    }
    if (button.dataset.lessonView === 'explore') button.disabled = !coachState.lesson;
  });
}

function renderCoachStudy() {
  const lesson = coachState.lesson;
  $('#coachStudy').classList.toggle('hidden', !lesson);
  if (!lesson) return;
  const variation = lesson.variations[coachState.variation];
  coachState.step = Math.max(0, Math.min(coachState.step, variation.steps.length));
  const step = variation.steps[coachState.step - 1];
  const game = new Chess(step?.fen || lesson.fen);
  const choices = $('#coachVariations');
  choices.replaceChildren();
  lesson.variations.forEach((line, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'study-choice';
    button.textContent = `${index === 0 ? '★ ' : ''}${line.san} · ${line.score}`;
    button.title = `${line.label} (evaluation for the side to move in the original position)`;
    button.setAttribute('aria-pressed', String(index === coachState.variation));
    button.addEventListener('click', () => {
      coachState.variation = index;
      coachState.step = 0;
      renderCoachStudy();
      $('#coachVariations').children[index].focus({ preventScroll: true });
    });
    choices.appendChild(button);
  });
  const board = $('#coachStudyBoard');
  board.replaceChildren();
  for (let i = 0; i < 64; i++) {
    const name = squareName(i);
    const [file, rank] = [name.charCodeAt(0) - 97, Number(name[1]) - 1];
    const square = document.createElement('div');
    square.className = `square ${(file + rank) % 2 === 0 ? 'dark' : 'light'}`;
    if (step && (name === step.from || name === step.to)) square.classList.add('last');
    if (game.isCheck() && game.get(name)?.type === 'k' && game.get(name)?.color === game.turn()) square.classList.add('check');
    const piece = game.get(name);
    if (piece) {
      const span = pieceGraphic(piece);
      square.appendChild(span);
    }
    if (i >= 56 || i % 8 === 0) {
      for (const [show, axis, text] of [[i >= 56, 'file', name[0]], [i % 8 === 0, 'rank', name[1]]]) {
        if (!show) continue;
        const label = document.createElement('span');
        label.className = `coord ${axis}`;
        label.textContent = text;
        square.appendChild(label);
      }
    }
    board.appendChild(square);
  }
  board.setAttribute('aria-label', `${step ? step.label : 'Starting position'}. ${game.turn() === 'w' ? 'White' : 'Black'} to move. FEN: ${game.fen()}`);
  const moves = $('#coachStudyMoves');
  moves.replaceChildren();
  [{ label: 'Start' }, ...variation.steps].forEach((move, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'study-move';
    button.textContent = move.label;
    button.setAttribute('aria-pressed', String(index === coachState.step));
    button.addEventListener('click', () => {
      coachState.step = index;
      renderCoachStudy();
      $('#coachStudyMoves').children[index].focus({ preventScroll: true });
    });
    moves.appendChild(button);
  });
  $('#coachStudyStep').textContent = `Step ${coachState.step} / ${variation.steps.length}`;
  $('#coachStudyPrev').disabled = coachState.step === 0;
  $('#coachStudyNext').disabled = coachState.step === variation.steps.length;
  const note = step?.color !== coachedColor() ? step?.note.replace(/\byour\b/gi, 'the opponent’s') : step?.note;
  $('#coachStudyNote').textContent = step ? `${step.color === coachedColor() ? 'Your move' : 'Opponent’s possible reply'}: ${step.label} — ${note}` : 'Your decision starts here. Compare your checks, captures, and threats before revealing the first move.';
  $('#coachStudySummary').textContent = coachState.step === variation.steps.length ? variation.summary : 'Follow the line one move at a time. The opponent can choose other replies; this example is not a forced sequence unless the position demands it.';
}

function renderOpeningCard(opening) {
  const name = $('#openingName');
  if (!name) return;
  const eco = $('#openingEco');
  const summary = $('#openingSummary');
  const plans = $('#openingPlans');
  const lineBtn = $('#openingLineBtn');

  plans.innerHTML = '';

  if (!opening) {
    eco.textContent = '';
    name.textContent = 'Not in a known line';
    summary.textContent =
      'You are out of the book. The coach will read the position from the engine instead.';
    if (lineBtn) lineBtn.disabled = true;
    return;
  }

  eco.textContent = opening.eco;
  name.textContent = opening.name;
  summary.textContent = opening.summary;
  if (lineBtn) lineBtn.disabled = false;

  const addPlan = (label, text) => {
    const paragraph = document.createElement('p');
    paragraph.className = 'opening-plan';
    const strong = document.createElement('b');
    strong.textContent = `${label}: `;
    paragraph.append(strong, document.createTextNode(text));
    plans.appendChild(paragraph);
  };

  addPlan(`Your plan (${coachedColor() === 'w' ? 'White' : 'Black'})`, coachedColor() === 'w' ? opening.white : opening.black);
}

function updateCoach() {
  if (state.mode !== 'coach') return;

  if (state.game.isGameOver()) {
    renderCoach(buildCoach({ fen: state.game.fen(), persona: coachState.persona, playerColor: coachedColor() }));
    return;
  }

  // Lines can be stale for a moment after a move or a jump in the history.
  if (!analysisView.set.length || analysisView.fen !== state.game.fen()) {
    updateCoachThinking();
    return;
  }

  const sans = computeSanList().slice(0, state.ply);
  const opening = findOpening(sans, state.startFen);
  coachState.opening = opening;
  computeCoachVerdict(opening, sans);

  const explanation = buildCoach({
    fen: state.game.fen(),
    lines: analysisView.set,
    sans,
    opening,
    verdict: coachState.verdict,
    persona: coachState.persona,
    depth: analysisView.depth,
    lastMove: coachState.lastMove,
    playerColor: coachedColor(),
    review: coachReview(),
  });

  renderCoach(explanation);
  renderOpeningCard(opening);
}

function updateCoachThinking() {
  if (state.mode !== 'coach') return;
  if (state.game.isGameOver()) {
    updateCoach();
    return;
  }
  const person = PERSONAS[coachState.persona];
  if (!isCoachedTurn()) {
    renderCoach(buildCoach({ fen: state.game.fen(), playerColor: coachedColor(), review: coachReview(), persona: coachState.persona }));
    renderOpeningCard(findOpening(computeSanList().slice(0, state.ply), state.startFen));
    return;
  }
  renderCoach({
    persona: person,
    intro: person.lines.quiet[0],
    headline: 'Finding your next move…',
    blocks: [],
  });
  renderOpeningCard(findOpening(computeSanList().slice(0, state.ply), state.startFen));
}

function setPersona(id) {
  if (!PERSONAS[id] || coachState.persona === id) return;
  coachState.persona = id;
  try {
    localStorage.setItem('chess-coach-persona', id);
  } catch {
    /* ignore storage errors */
  }
  if (state.mode === 'coach') updateCoach();
}

function loadOpeningLine(opening) {
  if (!opening) return;
  invalidateReview();

  const game = new Chess();
  const moves = [];
  for (const san of opening.moves) {
    let applied;
    try {
      applied = game.move(san);
    } catch {
      break;
    }
    if (!applied) break;
    moves.push({ from: applied.from, to: applied.to, promotion: applied.promotion });
  }

  state.startFen = DEFAULT_FEN;
  state.moves = moves;
  state.ply = moves.length;
  state.selected = null;
  state.legalTargets = [];
  state.analysisToken += 1;
  state.playToken += 1;
  state.bestUci = null;
  state.arrowUci = null;
  coachState.lastMove = null;
  coachState.verdict = null;
  engine.stop();
  if (state.engineReady) setEngineStatus('ready', 'ok');
  clearArrows();
  clearLines();
  resetEvalBar();

  rebuild();
  renderBoard();
  updateStatus();
  updateMoveList();
  updateFen();
  closeOpeningModal();
  toast(`Loaded ${moves.length} moves`);

  if (state.mode !== 'coach') {
    setMode('coach');
  } else {
    updateCoachThinking();
    scheduleAnalysis();
  }
}

/* ------------------------------------------------------------------ */
/* Opening library modal                                              */
/* ------------------------------------------------------------------ */

let openingReturnFocus = null;

function openOpeningModal() {
  openingReturnFocus = document.activeElement;
  renderOpeningList();
  $('#openingModal').classList.remove('hidden');
  document.body.classList.add('modal-open');
  $('.app').inert = true;
  // Focusing search on a phone opens the keyboard and obscures the library.
  const target = matchMedia('(pointer: coarse)').matches ? $('#openingCloseBtn') : $('#openingSearch');
  target.focus({ preventScroll: true });
}

function closeOpeningModal() {
  $('#openingModal').classList.add('hidden');
  document.body.classList.remove('modal-open');
  $('.app').inert = false;
  openingReturnFocus?.focus({ preventScroll: true });
}

function renderOpeningList() {
  const list = $('#openingList');
  const query = $('#openingSearch').value || '';
  const items = searchOpenings(query, coachState.libraryFilter);
  list.innerHTML = '';

  if (!items.length) {
    const empty = document.createElement('li');
    empty.className = 'empty-state small';
    empty.textContent = 'No opening matches that search.';
    list.appendChild(empty);
    renderOpeningDetail(null);
    return;
  }

  const selected = items.find((opening) => opening.id === coachState.librarySelected);

  for (const opening of items) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.id = opening.id;
    button.setAttribute('aria-pressed', String(opening.id === coachState.librarySelected));
    if (opening.id === coachState.librarySelected) button.classList.add('active');

    const name = document.createElement('span');
    name.className = 'ol-name';
    name.textContent = opening.name;

    const meta = document.createElement('span');
    meta.className = 'ol-meta';
    const family = opening.tags.includes('sicilian')
      ? 'Sicilian'
      : opening.tags.includes('e4')
        ? '1.e4'
        : '1.d4';
    meta.textContent = `${opening.eco} · ${family}`;

    button.append(name, meta);
    button.addEventListener('click', () => selectOpening(opening));
    item.appendChild(button);
    list.appendChild(item);
  }

  if (selected) {
    renderOpeningDetail(selected);
  } else {
    selectOpening(items[0]);
  }
}

function selectOpening(opening) {
  coachState.librarySelected = opening.id;
  document.querySelectorAll('#openingList button').forEach((button) => {
    button.classList.toggle('active', button.dataset.id === opening.id);
    button.setAttribute('aria-pressed', String(button.dataset.id === opening.id));
  });
  renderOpeningDetail(opening);
}

function renderOpeningDetail(opening) {
  const box = $('#openingDetail');
  box.innerHTML = '';
  $('#openingLoadBtn').disabled = !opening;

  if (!opening) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'Pick an opening from the list.';
    box.appendChild(empty);
    return;
  }

  const heading = document.createElement('h3');
  heading.textContent = opening.name;

  const eco = document.createElement('p');
  eco.className = 'eco';
  eco.textContent = `${opening.eco} · ${opening.tags.includes('sicilian') ? 'Sicilian (Black)' : opening.tags.includes('e4') ? 'White · 1.e4' : '1.d4'}`;

  const summary = document.createElement('p');
  summary.textContent = opening.summary;

  const lineLabel = document.createElement('h4');
  lineLabel.textContent = 'Main line';
  const line = document.createElement('p');
  line.className = 'opening-line';
  line.textContent = opening.moves.join(' ');

  const whiteLabel = document.createElement('h4');
  whiteLabel.textContent = 'White’s plan';
  const white = document.createElement('p');
  white.textContent = opening.white;

  const blackLabel = document.createElement('h4');
  blackLabel.textContent = 'Black’s plan';
  const black = document.createElement('p');
  black.textContent = opening.black;

  const ideasLabel = document.createElement('h4');
  ideasLabel.textContent = 'Key ideas';
  const ideas = document.createElement('ul');
  for (const idea of opening.ideas) {
    const entry = document.createElement('li');
    entry.textContent = idea;
    ideas.appendChild(entry);
  }

  const trapLabel = document.createElement('h4');
  trapLabel.textContent = 'Trap to know';
  const trap = document.createElement('p');
  trap.textContent = opening.trap;

  box.append(heading, eco, summary, lineLabel, line, whiteLabel, white, blackLabel, black, ideasLabel, ideas, trapLabel, trap);
}

/* ------------------------------------------------------------------ */
/* Arrows                                                             */
/* ------------------------------------------------------------------ */

function clearArrows() {
  arrowsEl.innerHTML = '';
}

function drawArrow(from, to, color = 'var(--color-board-arrow)') {
  const start = centerOf(from);
  const end = centerOf(to);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (!length) return;

  const ux = dx / length;
  const uy = dy / length;
  const tail = { x: start.x + ux * 0.24, y: start.y + uy * 0.24 };
  const tip = { x: end.x - ux * 0.2, y: end.y - uy * 0.2 };
  const base = { x: tip.x - ux * 0.34, y: tip.y - uy * 0.34 };
  const px = -uy;
  const py = ux;
  const halfWidth = 0.17;

  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', tail.x);
  line.setAttribute('y1', tail.y);
  line.setAttribute('x2', base.x);
  line.setAttribute('y2', base.y);
  line.setAttribute('stroke', color);
  line.setAttribute('stroke-width', '0.13');
  line.setAttribute('stroke-linecap', 'round');
  line.setAttribute('opacity', '0.9');

  const head = document.createElementNS(SVG_NS, 'polygon');
  head.setAttribute(
    'points',
    `${tip.x},${tip.y} ${base.x + px * halfWidth},${base.y + py * halfWidth} ${
      base.x - px * halfWidth
    },${base.y - py * halfWidth}`
  );
  head.setAttribute('fill', color);
  head.setAttribute('opacity', '0.9');

  arrowsEl.append(line, head);
}

function updateBestArrow(uci, fen) {
  if (state.mode === 'coach' && !isCoachedTurn()) {
    clearArrows();
    state.arrowUci = null;
    return;
  }
  if (state.arrowUci === uci) return;
  state.arrowUci = uci;
  clearArrows();
  if (!uci) return;
  if (fen !== state.game.fen()) return;
  drawArrow(uci.slice(0, 2), uci.slice(2, 4));
}

/* ------------------------------------------------------------------ */
/* FEN / PGN                                                          */
/* ------------------------------------------------------------------ */

function updateFen() {
  $('#fenOut').value = state.game.fen();
}

function copyText(text, label = 'Copied') {
  const done = () => toast(label);
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(done, () => toast('Copy failed', 'error'));
  } else {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
    done();
  }
}

function fieldError(inputId, message = '') {
  const input = document.getElementById(inputId);
  const error = document.getElementById(inputId === 'pgnText' ? 'pgnError' : 'fenError');
  input.setAttribute('aria-invalid', String(Boolean(message)));
  error.textContent = message;
  error.classList.toggle('hidden', !message);
  if (message) input.focus({ preventScroll: true });
}

function loadPgn() {
  fieldError('pgnText');
  const text = $('#pgnText').value.trim();
  if (!text) {
    fieldError('pgnText', 'Paste a PGN before choosing Load PGN.');
    return;
  }

  const game = new Chess();
  try {
    game.loadPgn(text);
  } catch (error) {
    fieldError('pgnText', `This PGN could not be loaded: ${error.message}`);
    return;
  }

  const history = game.history({ verbose: true });
  if (!history.length) {
    fieldError('pgnText', 'No moves found. Paste a PGN containing at least one move.');
    return;
  }

  for (let i = 0; i < history.length; i++) game.undo();

  invalidateReview();

  state.startFen = game.fen();
  state.moves = history.map((move) => ({
    from: move.from,
    to: move.to,
    promotion: move.promotion,
  }));
  state.ply = state.moves.length;
  state.selected = null;
  state.legalTargets = [];
  state.analysisToken += 1;
  state.bestUci = null;
  coachState.lastMove = null;
  coachState.verdict = null;
  engine.stop();
  clearArrows();

  rebuild();
  renderBoard();
  updateStatus();
  updateMoveList();
  updateFen();
  resetEvalBar();
  clearLines();
  if (state.mode === 'coach') updateCoachThinking();
  scheduleAnalysis();
  toast(`Loaded ${history.length} moves`);
}

function exportPgn() {
  const game = new Chess(state.startFen);
  for (let i = 0; i < state.ply; i++) {
    const move = state.moves[i];
    try {
      game.move({ from: move.from, to: move.to, promotion: move.promotion });
    } catch {
      break;
    }
  }
  game.setHeader('Event', 'Chess Helper');
  game.setHeader('Site', 'Local');
  game.setHeader('Date', new Date().toISOString().slice(0, 10).replace(/-/g, '.'));
  game.setHeader('White', '?');
  game.setHeader('Black', '?');
  game.setHeader('Result', '*');
  if (state.startFen !== DEFAULT_FEN) {
    game.setHeader('SetUp', '1');
    game.setHeader('FEN', state.startFen);
  }
  $('#pgnText').value = game.pgn();
  toast('PGN exported');
}

function loadFen() {
  fieldError('fenIn');
  const fen = $('#fenIn').value.trim();
  if (!fen) {
    fieldError('fenIn', 'Paste a FEN position before choosing Load.');
    return;
  }

  let game;
  try {
    game = new Chess(fen);
  } catch {
    fieldError('fenIn', 'This FEN is invalid. Check its six fields and that both kings are present.');
    return;
  }

  state.startFen = game.fen();
  invalidateReview();
  state.moves = [];
  state.ply = 0;
  state.selected = null;
  state.legalTargets = [];
  state.analysisToken += 1;
  state.bestUci = null;
  coachState.lastMove = null;
  coachState.verdict = null;
  engine.stop();
  clearArrows();
  rebuild();
  renderBoard();
  updateStatus();
  updateMoveList();
  updateFen();
  resetEvalBar();
  clearLines();
  if (state.mode === 'coach') updateCoachThinking();
  scheduleAnalysis();
  toast('Position loaded');
}

/* ------------------------------------------------------------------ */
/* New game / modes                                                   */
/* ------------------------------------------------------------------ */

function newGame() {
  invalidateReview();
  state.startFen = DEFAULT_FEN;
  state.moves = [];
  state.ply = 0;
  state.game = new Chess();
  state.selected = null;
  state.legalTargets = [];
  state.analysisToken += 1;
  state.playToken += 1;
  state.bestUci = null;
  state.arrowUci = null;
  state.engineThinking = false;
  state.pendingPromotion = null;
  coachState.lastMove = null;
  coachState.verdict = null;
  closePromotion();
  clearTimeout(state.analysisTimer);
  engine.stop();
  if (state.engineReady) setEngineStatus('ready', 'ok');
  engine.newGame().catch(() => {});
  clearArrows();
  clearLines();
  resetEvalBar();

  renderBoard();
  updateStatus();
  updateMoveList();
  updateFen();
  updatePlayUI();

  if (state.mode === 'coach') updateCoachThinking();
  if (state.mode === 'analyze' || state.mode === 'coach') scheduleAnalysis();
}

function setMode(mode) {
  if (state.mode === mode) return;
  pieceDrag.cancel();
  if (reviewState.running) {
    invalidateReview();
    engine.stop();
  }

  state.mode = mode;
  document.body.dataset.mode = mode;
  state.analysisToken += 1;
  state.playToken += 1;
  engine.stop();
  if (state.engineReady) setEngineStatus('ready', 'ok');
  clearTimeout(state.analysisTimer);
  closePromotion();

  document.querySelectorAll('.mode-btn').forEach((button) => {
    button.classList.toggle('active', button.dataset.mode === mode);
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  });

  $('#playCard').classList.toggle('hidden', mode !== 'play');
  $('#puzzleCard').classList.toggle('hidden', mode !== 'puzzle');
  $('#pgnCard').classList.toggle('hidden', mode !== 'analyze');
  $('#coachCard').classList.toggle('hidden', mode !== 'coach');
  $('#openingCard').classList.toggle('hidden', mode !== 'coach');
  $('#engineCard').classList.toggle('hidden', mode === 'puzzle');

  // Keep the active mode's controls first in both visual and keyboard order.
  const primaryCard = $({ analyze: '#engineCard', coach: '#coachCard', play: '#playCard', puzzle: '#puzzleCard' }[mode]);
  $('.sidebar').prepend(primaryCard);

  if (mode === 'play') {
    startPlayGame();
  } else if (mode === 'puzzle') {
    loadPuzzle(puzzleState.index);
  } else {
    state.arrowUci = null;
    clearArrows();
    updateStatus();
    updatePlayUI();
    if (mode === 'coach') {
      if (analysisView.fen === state.game.fen() && analysisView.set.length) {
        updateCoach();
      } else {
        updateCoachThinking();
      }
    }
    scheduleAnalysis();
  }
  $('#playBestBtn').disabled = mode === 'coach' && !isCoachedTurn();
  if (mode === 'coach') {
    renderLines(analysisView.set, state.game.fen(), analysisView.depth);
    if (isCoachedTurn() && analysisView.set.length < ANALYSIS_CANDIDATES) scheduleAnalysis();
  }
  renderPlayers();
  updateMoveList();
}

/* ------------------------------------------------------------------ */
/* Play vs computer                                                   */
/* ------------------------------------------------------------------ */

function populateLevels() {
  const select = $('#playLevel');
  LEVELS.forEach((level, index) => {
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = level.label;
    select.appendChild(option);
  });
  select.value = String(state.level);
}

function startPlayGame() {
  const choice = $('#playSide').value;
  state.userColor = choice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : choice;
  state.flipped = state.userColor === 'b';
  state.playToken += 1;
  newGame();
  state.engineThinking = false;
  updatePlayUI();
  if (state.userColor === 'b') maybeEngineMove();
}

function updatePlayUI() {
  const status = $('#playStatus');
  if (!status) return;

  if (!state.engineReady) {
    status.textContent = 'Engine loading…';
    return;
  }
  if (state.mode !== 'play') {
    status.textContent = 'Switch to Play mode to start a game.';
    return;
  }
  if (state.game.isGameOver()) {
    status.textContent = 'Game over.';
    return;
  }
  if (state.engineThinking) {
    status.textContent = 'Engine is thinking…';
    return;
  }
  if (state.ply !== state.moves.length) {
    status.textContent = 'Viewing history — jump to the last move to continue.';
    return;
  }
  status.textContent = state.game.turn() === state.userColor ? 'Your move.' : 'Engine to move.';
}

async function maybeEngineMove() {
  if (state.mode !== 'play') return;
  if (!state.engineReady) return;
  if (state.engineThinking) return;
  if (state.ply !== state.moves.length) return;
  if (state.game.isGameOver()) return;
  if (state.game.turn() === state.userColor) return;

  const level = LEVELS[state.level];
  const token = ++state.playToken;
  const fen = state.game.fen();
  state.engineThinking = true;
  updatePlayUI();
  setEngineStatus('engine thinking…', 'busy');

  try {
    const result = await engine.search(fen, {
      depth: level.depth,
      movetime: level.movetime,
      ...searchHistory(),
      skill: level.skill,
      multipv: 1,
      timeoutMs: 20000,
    });

    if (token !== state.playToken || state.mode !== 'play' || state.game.fen() !== fen || result.cancelled) return;
    if (state.ply !== state.moves.length) return;
    if (result.best) {
      const evaluation = result.lines.find(line => line.pv[0] === result.best);
      if (evaluation) cacheEvaluation(fen, evaluation, result.best, result.lines);
      commitMove(uciToMove(result.best));
    }
  } catch (error) {
    console.error(error);
  } finally {
    if (token === state.playToken) {
      state.engineThinking = false;
      updatePlayUI();
      setEngineStatus('ready', 'ok');
    }
  }
}

function uciToMove(uci) {
  return {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? uci[4] : undefined,
  };
}

/* ------------------------------------------------------------------ */
/* Puzzles                                                            */
/* ------------------------------------------------------------------ */

function populatePuzzles() {
  const select = $('#puzzleSelect');
  PUZZLES.forEach((puzzle, index) => {
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = `${index + 1}. ${puzzle.name} (${puzzle.theme})`;
    select.appendChild(option);
  });
}

function loadPuzzle(index) {
  const puzzle = PUZZLES[index];
  if (!puzzle) return;

  invalidateReview();

  clearTimeout(puzzleState.replyTimer);
  puzzleState.replyTimer = null;
  puzzleState.index = index;
  puzzleState.data = puzzle;
  puzzleState.step = 0;
  puzzleState.solved = false;
  puzzleState.busy = false;
  puzzleState.showingSolution = false;
  puzzleState.userTurn = true;

  state.startFen = puzzle.fen;
  state.moves = [];
  state.ply = 0;
  state.game = new Chess(puzzle.fen);
  state.selected = null;
  state.legalTargets = [];
  state.analysisToken += 1;
  state.playToken += 1;
  state.flipped = state.game.turn() === 'b';
  state.bestUci = null;
  state.arrowUci = null;
  engine.stop();
  if (state.engineReady) setEngineStatus('ready', 'ok');
  clearArrows();
  clearLines();
  resetEvalBar();

  $('#puzzleSelect').value = String(index);
  setPuzzleFeedback(`Find the best move — ${puzzle.theme.toLowerCase()}.`, '');
  renderBoard();
  updateStatus();
  updateMoveList();
  updateFen();
}

function puzzleUserMove(move) {
  if (!puzzleState.userTurn || puzzleState.solved || puzzleState.busy) return false;

  const expected = puzzleState.data.moves[puzzleState.step];
  const played = move.from + move.to + (move.promotion || '');

  if (played !== expected) {
    const continuation = findForcedMate(state.game.fen(), puzzleState.data.moves.length - puzzleState.step, played);
    if (continuation) {
      // Keep the original puzzle immutable; follow the proven alternate line.
      puzzleState.data = { ...puzzleState.data, moves: [...puzzleState.data.moves.slice(0, puzzleState.step), ...continuation] };
    } else {
      state.selected = null;
      state.legalTargets = [];
      renderBoard();
      flashWrong(move.from, move.to);
      setPuzzleFeedback('This move does not force mate in time — try again.', 'bad');
      return false;
    }
  }

  puzzleState.userTurn = false;
  puzzleState.busy = true;
  commitMove(move);
  return true;
}

function puzzleAfterMove() {
  const puzzle = puzzleState.data;
  if (!puzzle) return;

  puzzleState.step += 1;

  if (puzzleState.step >= puzzle.moves.length) {
    finishPuzzle(true);
    return;
  }

  if (puzzleState.showingSolution) return;

  if (puzzleState.step % 2 === 1) {
    puzzleState.userTurn = false;
    puzzleState.busy = true;
    setPuzzleFeedback('Good! Watch the reply…', 'good');
    puzzleState.replyTimer = setTimeout(() => {
      if (state.mode !== 'puzzle' || puzzleState.data !== puzzle) return;
      puzzleState.replyTimer = null;
      commitMove(uciToMove(puzzle.moves[puzzleState.step]));
    }, 450);
  } else {
    puzzleState.userTurn = true;
    puzzleState.busy = false;
    setPuzzleFeedback('Keep going — find the finish.', '');
  }
}

function finishPuzzle(success) {
  clearTimeout(puzzleState.replyTimer);
  puzzleState.replyTimer = null;
  puzzleState.solved = true;
  puzzleState.userTurn = false;
  puzzleState.busy = false;
  puzzleState.showingSolution = false;

  if (success) {
    setPuzzleFeedback('Solved! 🎉', 'good');
    toast('Puzzle solved!');
  }

  renderBoard();
  updateStatus();
}

function setPuzzleFeedback(text, kind) {
  const feedback = $('#puzzleFeedback');
  feedback.textContent = text;
  feedback.className = `puzzle-feedback ${kind}`;
}

function flashWrong(from, to) {
  const a = squareEl(from);
  const b = squareEl(to);
  [a, b].forEach((square) => square?.classList.add('wrong'));
  setTimeout(() => {
    [a, b].forEach((square) => square?.classList.remove('wrong'));
  }, 600);
}

function showHint() {
  if (!puzzleState.data || puzzleState.solved || puzzleState.busy) return;
  if (puzzleState.step % 2 === 1) return;

  const expected = puzzleState.data.moves[puzzleState.step];
  if (!expected) return;

  clearArrows();
  state.arrowUci = null;
  drawArrow(expected.slice(0, 2), expected.slice(2, 4), 'var(--color-warning)');

  const game = new Chess(state.game.fen());
  try {
    const move = game.move({
      from: expected.slice(0, 2),
      to: expected.slice(2, 4),
      promotion: expected.length > 4 ? expected[4] : undefined,
    });
    setPuzzleFeedback(`Hint: ${move.san}`, 'hint');
  } catch {
    /* ignore */
  }
}

function showSolution() {
  if (!puzzleState.data || puzzleState.solved || puzzleState.showingSolution) return;

  clearTimeout(puzzleState.replyTimer);
  puzzleState.replyTimer = null;
  puzzleState.showingSolution = true;
  puzzleState.userTurn = false;
  puzzleState.busy = true;

  const puzzle = puzzleState.data;
  const remaining = puzzle.moves.slice(puzzleState.step);
  let index = 0;

  const tick = () => {
    if (state.mode !== 'puzzle' || puzzleState.data !== puzzle || puzzleState.solved) {
      puzzleState.showingSolution = false;
      return;
    }
    if (index >= remaining.length) {
      puzzleState.showingSolution = false;
      if (!puzzleState.solved) finishPuzzle(true);
      return;
    }
    commitMove(uciToMove(remaining[index++]));
    setTimeout(tick, 600);
  };

  tick();
}

function nextPuzzle() {
  loadPuzzle((puzzleState.index + 1) % PUZZLES.length);
}

/* ------------------------------------------------------------------ */
/* Misc UI                                                            */
/* ------------------------------------------------------------------ */

let toastTimer = null;
function toast(message, kind = '') {
  const el = $('#toast');
  el.textContent = message;
  el.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.className = 'toast';
  }, 2200);
}

function flipBoard() {
  state.flipped = !state.flipped;
  renderBoard();
  if (state.mode === 'coach') {
    coachState.verdict = null;
    updateCoach();
    renderLines(analysisView.set, state.game.fen(), analysisView.depth);
    state.arrowUci = null;
    updateBestArrow(state.bestUci, state.game.fen());
  } else renderCoachStudy();
}

function resetCurrent() {
  if (state.mode === 'play') {
    startPlayGame();
  } else if (state.mode === 'puzzle') {
    loadPuzzle(puzzleState.index);
  } else {
    newGame();
  }
}

function playBestMove() {
  if (state.mode === 'coach' && !isCoachedTurn()) return;
  if (!state.bestUci) {
    toast('No best move yet', 'error');
    return;
  }
  if (state.mode === 'play' && state.game.turn() !== state.userColor) return;

  const move = uciToMove(state.bestUci);
  const legal = state.game
    .moves({ square: move.from, verbose: true })
    .some((candidate) => candidate.to === move.to);
  if (!legal) {
    toast('Best move is from a previous position', 'error');
    return;
  }

  if (state.mode === 'puzzle') {
    userMove(move.from, move.to, move.promotion);
  } else {
    commitMove(move);
  }
}

/* ------------------------------------------------------------------ */
/* Wiring                                                             */
/* ------------------------------------------------------------------ */

function bindUi() {
  document.querySelectorAll('.mode-btn').forEach((button) => {
    button.addEventListener('click', () => setMode(button.dataset.mode));
  });

  $('#flipBtn').addEventListener('click', flipBoard);
  $('#resetBtn').addEventListener('click', resetCurrent);

  $('#autoAnalyze').addEventListener('change', (event) => {
    state.autoAnalyze = event.target.checked;
    if (state.autoAnalyze) scheduleAnalysis();
    else clearTimeout(state.analysisTimer);
  });

  const depthInput = $('#depth');
  depthInput.value = String(state.depth);
  $('#depthVal').textContent = String(state.depth);
  depthInput.addEventListener('input', (event) => {
    state.depth = Number(event.target.value);
    $('#depthVal').textContent = String(state.depth);
  });
  depthInput.addEventListener('change', () => scheduleAnalysis());

  $('#analyzeBtn').addEventListener('click', () => runAnalysis(true));
  $('#reviewBtn').addEventListener('click', runGameReview);
  $('#stopBtn').addEventListener('click', () => {
    if (reviewState.running) invalidateReview();
    clearTimeout(state.analysisTimer);
    state.analysisToken += 1;
    state.analysisBusy = false;
    engine.stop();
    setEngineStatus('stopped');
  });
  $('#playBestBtn').addEventListener('click', playBestMove);
  $('#explainPositionBtn').addEventListener('click', () => {
    setMode('coach');
    $('#coachCard').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });

  $('#firstBtn').addEventListener('click', () => goToPly(0));
  $('#prevBtn').addEventListener('click', () => goToPly(state.ply - 1));
  $('#nextBtn').addEventListener('click', () => goToPly(state.ply + 1));
  $('#lastBtn').addEventListener('click', () => goToPly(state.moves.length));

  $('#moveList').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-ply]');
    if (button) goToPly(Number(button.dataset.ply));
  });

  $('#reviewCard').addEventListener('click', (event) => {
    const filterButton = event.target.closest('[data-review-filter]');
    if (filterButton) {
      const { reviewFilter: key, reviewColor: color } = filterButton.dataset;
      reviewState.filter = reviewState.filter?.key === key && reviewState.filter?.color === color ? null : { key, color };
      updateReviewUi();
      return;
    }
    const moveButton = event.target.closest('#reviewMoves [data-ply]');
    if (moveButton) goToPly(Number(moveButton.dataset.ply));
  });
  $('#reviewClearFilter').addEventListener('click', () => {
    reviewState.filter = null;
    updateReviewUi();
  });

  $('#importPgnBtn').addEventListener('click', loadPgn);
  $('#pgnText').addEventListener('input', () => fieldError('pgnText'));
  $('#fenIn').addEventListener('input', () => fieldError('fenIn'));
  $('#exportPgnBtn').addEventListener('click', exportPgn);
  $('#copyPgnBtn').addEventListener('click', () => {
    if (!$('#pgnText').value.trim()) exportPgn();
    copyText($('#pgnText').value, 'PGN copied');
  });
  $('#copyFenBtn').addEventListener('click', () => copyText(state.game.fen(), 'FEN copied'));
  $('#loadFenBtn').addEventListener('click', loadFen);

  $('#playSide').addEventListener('change', () => {
    if (state.mode === 'play') startPlayGame();
  });
  $('#playLevel').addEventListener('change', (event) => {
    state.level = Number(event.target.value);
  });
  $('#newPlayBtn').addEventListener('click', startPlayGame);

  $('#puzzleSelect').addEventListener('change', (event) => {
    loadPuzzle(Number(event.target.value));
  });
  $('#hintBtn').addEventListener('click', showHint);
  $('#solutionBtn').addEventListener('click', showSolution);
  $('#nextPuzzleBtn').addEventListener('click', nextPuzzle);

  $('#promoCancel').addEventListener('click', closePromotion);
  $('#promotion').addEventListener('click', (event) => {
    if (event.target.id === 'promotion') closePromotion();
  });

  document.querySelectorAll('.coach-chip').forEach((button) => {
    button.addEventListener('click', () => setPersona(button.dataset.coach));
  });
  $('#coachPlayBtn').addEventListener('click', playBestMove);
  $('#coachRefreshBtn').addEventListener('click', () => runAnalysis(true));
  document.querySelectorAll('[data-lesson-view]').forEach((button) => {
    button.addEventListener('click', () => {
      coachState.view = button.dataset.lessonView;
      syncLessonView();
    });
  });
  $('#coachStudyPrev').addEventListener('click', () => {
    coachState.step -= 1;
    renderCoachStudy();
  });
  $('#coachStudyNext').addEventListener('click', () => {
    coachState.step += 1;
    renderCoachStudy();
  });

  $('#openingLibraryBtn').addEventListener('click', openOpeningModal);
  $('#openingCloseBtn').addEventListener('click', closeOpeningModal);
  $('#openingModal').addEventListener('click', (event) => {
    if (event.target.id === 'openingModal') closeOpeningModal();
  });
  $('#openingSearch').addEventListener('input', renderOpeningList);
  document.querySelectorAll('.filter').forEach((button) => {
    button.addEventListener('click', () => {
      coachState.libraryFilter = button.dataset.filter;
      document.querySelectorAll('.filter').forEach((other) => {
        other.classList.toggle('active', other === button);
        other.setAttribute('aria-pressed', String(other === button));
      });
      renderOpeningList();
    });
  });
  $('#openingLoadBtn').addEventListener('click', () => {
    const opening = OPENINGS.find((entry) => entry.id === coachState.librarySelected);
    if (opening) loadOpeningLine(opening);
  });
  $('#openingLineBtn').addEventListener('click', () => {
    const opening = OPENINGS.find((entry) => entry.id === coachState.opening?.id);
    if (opening) loadOpeningLine(opening);
  });

  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented) return;
    if (!$('#promotion').classList.contains('hidden')) {
      if (event.key === 'Escape') { event.preventDefault(); closePromotion(); }
      if (event.key === 'Tab') trapDialogFocus(event, $('#promotion'));
      return;
    }
    if (!$('#openingModal').classList.contains('hidden')) {
      if (event.key === 'Escape') closeOpeningModal();
      if (event.key === 'Tab') trapDialogFocus(event, $('#openingModal'));
      return;
    }
    if (event.target.matches('input, textarea, select')) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goToPly(state.ply - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goToPly(state.ply + 1);
    } else if (event.key === 'f') {
      flipBoard();
    }
  });
}

function trapDialogFocus(event, dialog) {
  const controls = [...dialog.querySelectorAll('button:not(:disabled), input, select, textarea, [tabindex="0"]')].filter((element) => element.getClientRects().length && !element.closest('[inert]'));
  const first = controls[0];
  const last = controls.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

async function initEngine() {
  try {
    await engine.init();
    state.engineReady = true;
    updateReviewUi();
    setEngineStatus('ready', 'ok');
    updatePlayUI();
    if (state.mode === 'play') maybeEngineMove();
    scheduleAnalysis();
  } catch (error) {
    console.error(error);
    setEngineStatus('failed to load', 'err');
    toast('Stockfish failed to load. Serve the app over http://, not file://', 'error');
  }
}

function init() {
  buildBoard();
  populateLevels();
  populatePuzzles();
  bindUi();

  try {
    const savedPersona = localStorage.getItem('chess-coach-persona');
    if (savedPersona && PERSONAS[savedPersona]) coachState.persona = savedPersona;
  } catch {
    /* ignore storage errors */
  }

  newGame();

  if (location.protocol === 'file:') {
    $('#fileWarning').classList.remove('hidden');
  }

  initEngine();
}

init();
