import assert from 'node:assert/strict';
import { evaluationBarState, winChancePercent } from '../js/evaluation.js';

assert.equal(evaluationBarState({ cp: 0 }).label, '0.00');
assert.equal(evaluationBarState({ cp: 550 }).label, '+5.50');
assert.equal(evaluationBarState({ cp: -551 }).label, '-5.51');
assert.equal(evaluationBarState({ cp: 10000 }).label, '+100.0');
for (const cp of [-100000, -550, -100, -1, 0, 1, 100, 550, 100000]) {
  const white = evaluationBarState({ cp });
  const black = evaluationBarState({ cp: -cp });
  assert(white.percent >= 0 && white.percent <= 100);
  assert(Math.abs(white.percent + black.percent - 100) < 1e-10);
  assert.equal(white.percent, winChancePercent({ type: 'cp', value: cp }));
}
assert(Math.abs(evaluationBarState({ cp: 550 }).percent - 88.34) < 0.02);
assert.equal(evaluationBarState({ cp: 0, mate: 3 }).percent, 100);
assert.equal(evaluationBarState({ cp: 0, mate: -3 }).percent, 0);
assert.equal(evaluationBarState({ cp: 0, mate: 3 }).label, '#3');
assert.equal(evaluationBarState({ cp: 0, mate: -3 }).label, '#−3');
assert.equal(evaluationBarState({ winner: 'w' }).percent, 100);
assert.equal(evaluationBarState({ winner: 'b' }).percent, 0);
assert.equal(evaluationBarState({ winner: 'w' }).label, '1–0');
console.log('PASS signed precision, extremes, shared probability scale, color symmetry, and mate evaluations');
