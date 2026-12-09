const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const duration = () => reducedMotion() ? 0 : parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--motion-duration-piece')) || 180;
const easing = () => getComputedStyle(document.documentElement).getPropertyValue('--motion-easing-piece').trim();

export function snapshotPieces(board) {
  return new Map([...board.querySelectorAll('.square > .piece:not(.piece-captured)')].map(piece => [piece.parentElement.dataset.square, {
    identity: piece.dataset.piece,
    rect: piece.getBoundingClientRect(),
    graphic: piece.cloneNode(true),
  }]));
}

// Animate from measured pixels, including an in-flight piece or a released
// drag. Each piece has one owner; selection redraws never restart its motion.
export function animatePiece(piece, from) {
  const square = piece.parentElement;
  piece.getAnimations().forEach(animation => animation.cancel());
  const to = piece.getBoundingClientRect();
  if (!duration() || !to.width || !from.width) return;
  square.classList.add('is-moving');
  const animation = piece.animate([
    { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})` },
    { transform: 'translate(0, 0) scale(1)' },
  ], { duration: duration(), easing: easing(), composite: 'replace' });
  const finish = () => {
    if (!piece.getAnimations().some(item => item.playState === 'running')) square.classList.remove('is-moving');
  };
  animation.finished.then(finish, finish);
}

export function fadeCapture(board, captured, squareName) {
  if (!captured || !duration()) return;
  const square = board.querySelector(`[data-square="${squareName}"]`);
  const ghost = captured.graphic;
  ghost.classList.add('piece-captured');
  square.appendChild(ghost);
  const animation = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: duration() * 0.65, easing: 'ease-out' });
  animation.finished.then(() => ghost.remove(), () => ghost.remove());
}

export class PieceDrag {
  constructor(board, callbacks) {
    this.board = board;
    this.callbacks = callbacks;
    this.active = null;
    this.suppressClick = false;
    board.addEventListener('pointerdown', event => this.down(event));
    board.addEventListener('pointermove', event => this.move(event));
    board.addEventListener('pointerup', event => this.up(event));
    board.addEventListener('pointercancel', () => this.cancel());
    // Some headless/mobile input implementations report lostpointercapture
    // while still delivering pointermove/up to the board. The release/cancel
    // events below are the authoritative end of a gesture.
    board.addEventListener('dragstart', event => event.preventDefault());
    board.addEventListener('click', event => {
      if (this.suppressClick && event.detail !== 0) {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.suppressClick = false;
      }
    }, true);
    window.addEventListener('blur', () => this.cancel());
    window.addEventListener('resize', () => this.cancel());
    window.addEventListener('scroll', () => this.cancel(), { passive: true, capture: true });
    window.addEventListener('keydown', event => { if (event.key === 'Escape') this.cancel(); }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.cancel(); });
  }

  down(event) {
    this.suppressClick = false;
    if (!event.isPrimary || event.button !== 0 || this.active) return;
    const square = event.target.closest('.square');
    if (!square || square.parentElement !== this.board) return;
    const from = square.dataset.square;
    if (!this.callbacks.canStart(from)) return;
    const selected = square.getAttribute('aria-pressed') === 'true';
    // An unselected touch square remains scrollable. Tap to select, then drag
    // that piece with touch-action:none, or tap a destination as before.
    if (event.pointerType === 'touch' && !selected) return;
    event.preventDefault();
    this.clearReturning();
    square.focus({ preventScroll: true });
    this.callbacks.select(from);
    const piece = square.querySelector('.piece');
    const rect = piece.getBoundingClientRect();
    const ghost = document.createElement('div');
    ghost.className = 'piece-drag';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
    ghost.appendChild(piece.cloneNode(true));
    document.body.appendChild(ghost);
    this.active = { id: event.pointerId, from, square, ghost, selected, context: this.callbacks.context(),
      startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, moved: false };
    this.board.setPointerCapture(event.pointerId);
    this.board.classList.add('is-dragging');
    square.classList.add('is-drag-origin');
    this.position();
  }

  position() {
    const drag = this.active;
    if (!drag) return;
    drag.ghost.style.transform = `translate3d(${drag.x - drag.ghost.offsetWidth / 2}px, ${drag.y - drag.ghost.offsetHeight / 2}px, 0)`;
    this.board.querySelector('.drop-target')?.classList.remove('drop-target');
    const square = this.target(drag.x, drag.y);
    if (square && this.callbacks.isLegal(drag.from, square.dataset.square)) square.classList.add('drop-target');
  }

  target(x, y) {
    const square = document.elementFromPoint(x, y)?.closest('.square');
    return square?.parentElement === this.board ? square : null;
  }

  move(event) {
    const drag = this.active;
    if (!drag || event.pointerId !== drag.id) return;
    event.preventDefault();
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.moved ||= Math.hypot(drag.x - drag.startX, drag.y - drag.startY) > 4;
    if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = null; this.position(); });
  }

  up(event) {
    const drag = this.active;
    if (!drag || event.pointerId !== drag.id) return;
    event.preventDefault();
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.moved ||= Math.hypot(drag.x - drag.startX, drag.y - drag.startY) > 4;
    this.position();
    const target = this.target(drag.x, drag.y)?.dataset.square;
    const origin = drag.ghost.firstElementChild.getBoundingClientRect();
    this.release();
    this.suppressClick = true;
    if (!drag.moved && target === drag.from) {
      drag.ghost.remove();
      if (drag.selected) this.callbacks.deselect();
      // A plain mouse press still behaves like the original click-to-select
      // interaction. Only a second press on the selected piece toggles it off.
      return;
    }
    if (target && this.callbacks.isLegal(drag.from, target)) {
      // Render the real piece from its release position, never from its old square.
      drag.ghost.remove();
      this.callbacks.drop(drag.from, target, origin);
    } else {
      this.returnPiece(drag);
    }
  }

  returnPiece(drag) {
    const piece = drag.square.querySelector('.piece');
    if (!piece || !duration()) { drag.ghost.remove(); return; }
    const to = piece.getBoundingClientRect();
    const from = drag.ghost.getBoundingClientRect();
    piece.style.visibility = 'hidden';
    this.returning = { ghost: drag.ghost, piece };
    drag.ghost.classList.add('is-returning');
    const animation = drag.ghost.animate([
      { transform: `translate3d(${from.left}px, ${from.top}px, 0)` },
      { transform: `translate3d(${to.left}px, ${to.top}px, 0)` },
    ], { duration: duration(), easing: easing(), fill: 'forwards' });
    const finish = () => { if (this.returning?.ghost === drag.ghost) this.clearReturning(); };
    animation.finished.then(finish, finish);
  }

  clearReturning() {
    if (!this.returning) return;
    this.returning.piece.style.visibility = '';
    this.returning.ghost.remove();
    this.returning = null;
  }

  release() {
    const drag = this.active;
    this.active = null;
    cancelAnimationFrame(this.frame);
    this.frame = null;
    this.board.classList.remove('is-dragging');
    this.board.querySelector('.drop-target')?.classList.remove('drop-target');
    drag?.square.classList.remove('is-drag-origin');
    if (drag && this.board.hasPointerCapture(drag.id)) this.board.releasePointerCapture(drag.id);
  }

  cancel() {
    if (this.active) {
      this.active.ghost.remove();
      this.release();
      this.suppressClick = true;
    }
    this.clearReturning();
  }

  sync() {
    if (this.active && this.active.context !== this.callbacks.context()) this.cancel();
  }
}
