import assert from 'node:assert/strict';
import { Chess } from '../vendor/chess.js';
import { PUZZLES } from '../js/puzzles.js';
import { findForcedMate } from '../js/mate.js';
const play = (game, move) => game.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] });
for (const puzzle of PUZZLES) {
  const solution = findForcedMate(puzzle.fen, puzzle.moves.length, puzzle.moves[0]);
  assert(solution, `${puzzle.name} forces mate against every reply`);
  const game = new Chess(puzzle.fen);
  for (const move of solution) play(game, move);
  assert(game.isCheckmate(), `${puzzle.name} proof line finishes in checkmate`);
}
const ladder = PUZZLES.find(puzzle => puzzle.name === 'Two-rook ladder');
const alternate = findForcedMate(ladder.fen, 3, 'b1b7');
assert(alternate, 'the other rook can also start a forced ladder mate');
assert.notEqual(alternate[0], ladder.moves[0]);
const queen = PUZZLES.find(puzzle => puzzle.name === 'Queen + king');
assert.equal(findForcedMate(queen.fen, 3, 'g1g7'), null, 'a tempting queen sacrifice is not a forced mate');
assert.equal(findForcedMate(ladder.fen, 1, 'a1a7'), null, 'mate in two is not accepted as mate in one');
assert.equal(findForcedMate('7k/5K2/8/8/8/8/8/6Q1 w - - 0 1', 1, 'g1g6'), null, 'stalemate is not checkmate');
assert.equal(findForcedMate(ladder.fen, 3, 'a1a9'), null, 'illegal input rejected');
assert.equal(findForcedMate(new Chess().fen(), 1), null, 'ordinary legal moves are not mistaken for mates');
console.log('PASS all 12 forced mates, alternative solution, strongest defense, deadline, stalemate, and illegal-move rejection');
