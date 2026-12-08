import { Chess } from '../vendor/chess.js';

const uci = move => move.from + move.to + (move.promotion || '');

// Exact, bounded mate proof for the short built-in puzzles. On the defender's
// turn EVERY legal reply must lead to mate, not just the stored sample reply.
export function findForcedMate(fen, plies, firstUci = null) {
  if (!Number.isInteger(plies) || plies < 1 || plies > 3) return null;
  const game = new Chess(fen);
  const attacker = game.turn();
  const memo = new Map();
  let nodes = 0;
  function solve(remaining) {
    if (++nodes > 20000) return null; // Bound work on mobile for imported positions.
    const moves = game.moves({ verbose: true });
    if (!moves.length) return game.isCheck() && game.turn() !== attacker ? [] : null;
    if (remaining <= 0 || game.isDraw()) return null;
    const key = `${game.fen()}|${remaining}`;
    if (memo.has(key)) return memo.get(key);
    const attacking = game.turn() === attacker;
    moves.sort((a, b) => Number(/[+#]/.test(b.san)) - Number(/[+#]/.test(a.san)));
    let chosen = null;
    for (const move of moves) {
      // With a single ply left, only an immediate checkmate can work.
      if (remaining === 1 && attacking && !move.san.endsWith('#')) continue;
      game.move(move);
      const continuation = solve(remaining - 1);
      game.undo();
      if (!attacking && continuation === null) { memo.set(key, null); return null; }
      if (continuation === null) continue;
      const line = [uci(move), ...continuation];
      if (!chosen || (attacking ? line.length < chosen.length : line.length > chosen.length)) chosen = line;
      if (attacking && line.length === 1) break;
    }
    memo.set(key, chosen);
    return chosen;
  }
  if (!firstUci) return solve(plies);
  const move = game.moves({ verbose: true }).find(move => uci(move) === firstUci);
  if (!move) return null;
  game.move(move);
  const rest = solve(plies - 1);
  return rest === null ? null : [firstUci, ...rest];
}
