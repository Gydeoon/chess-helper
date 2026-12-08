import assert from 'node:assert/strict';
import { StockfishEngine, parseInfo } from '../js/engine.js';

const tick = () => new Promise(resolve => setImmediate(resolve));
class WorkerDouble {
  static instances = [];
  constructor() { this.commands = []; WorkerDouble.instances.push(this); }
  postMessage(command) {
    this.commands.push(command);
    if (command === 'uci') queueMicrotask(() => this.emit('uciok'));
    if (command === 'isready') queueMicrotask(() => this.emit('readyok'));
  }
  emit(data) { this.onmessage?.({ data }); }
  terminate() { this.terminated = true; }
}
globalThis.Worker = WorkerDouble;
const fen = 'start-position-placeholder';
const engine = new StockfishEngine('test-worker');
await Promise.all([engine.init(), engine.init()]);
assert.equal(WorkerDouble.instances.length, 1, 'concurrent initialization shares a worker');
let worker = engine.worker;
assert(worker.commands.includes('setoption name Threads value 1'));
const updates = [];
const search = engine.search(fen, { depth: 18, movetime: 2000, multipv: 2,
  startFen: fen, moves: ['g1f3', 'g8f6', 'f3g1'], onUpdate: update => updates.push(update) });
await tick();
assert(worker.commands.includes(`position fen ${fen} moves g1f3 g8f6 f3g1`));
assert(worker.commands.includes('go depth 18 movetime 2000'));
const info = (depth, slot, cp, move, bound = '') => `info depth ${depth} multipv ${slot} score cp ${cp} ${bound} nodes 500 pv ${move}`;
worker.emit(info(6, 1, 40, 'e2e4'));
assert.equal(updates.length, 0, 'partial depth is not published');
worker.emit(info(6, 2, 30, 'd2d4'));
assert.equal(updates.length, 1);
worker.emit(info(7, 1, 90, 'g1f3', 'lowerbound'));
worker.emit(info(7, 2, 10, 'c2c4'));
assert.equal(updates.length, 1, 'bounds never become exact comparisons');
worker.emit(info(7, 1, 35, 'g1f3'));
assert.equal(updates.length, 2);
worker.emit(info(8, 1, 45, 'e2e4'));
worker.emit('bestmove g1f3 ponder d7d5');
const result = await search;
assert.deepEqual(result.lines.map(line => line.depth), [7, 7], 'interrupted iteration keeps the complete depth');
assert.equal(result.best, 'g1f3');
assert.equal(result.ponder, 'd7d5');

const active = engine.search(fen);
await tick();
const superseded = engine.search('superseded');
const latest = engine.search('latest');
const goCount = worker.commands.filter(command => command.startsWith('go ')).length;
assert(worker.commands.includes('stop'));
worker.emit(info(22, 1, 900, 'a2a4'));
worker.emit('bestmove a2a4');
assert.equal((await active).cancelled, true);
assert.equal((await superseded).cancelled, true);
await tick();
assert.equal(worker.commands.filter(command => command.startsWith('go ')).length, goCount + 1);
assert(!worker.commands.includes('position fen superseded'), 'obsolete queued searches never run');
worker.emit(info(9, 1, 20, 'b2b4'));
worker.emit('bestmove b2b4');
assert.equal((await latest).best, 'b2b4');

const failed = engine.search(fen);
await tick();
worker.onerror({ message: 'simulated crash', preventDefault() {} });
await assert.rejects(failed, /simulated crash/);
assert(worker.terminated);
const recovered = engine.search(fen);
await tick();
worker = engine.worker;
assert.equal(WorkerDouble.instances.length, 2, 'search recovers with a new worker after failure');
worker.emit(info(1, 1, 10, 'h2h4'));
worker.emit('bestmove h2h4');
assert.equal((await recovered).best, 'h2h4');
const stalledWorker = worker;
await assert.rejects(engine.search(fen, { timeoutMs: 1 }), /did not stop in time/);
assert(stalledWorker.terminated, 'unresponsive search terminates before the queue is released');
const afterTimeout = engine.search(fen);
await tick();
stalledWorker.emit('bestmove a2a3');
worker = engine.worker;
worker.emit(info(1, 1, 10, 'g2g3'));
worker.emit('bestmove g2g3');
assert.equal((await afterTimeout).best, 'g2g3', 'late messages from a discarded worker cannot finish another search');
engine.quit();

assert.equal(parseInfo('info depth 7 pv e2e4'), null, 'missing score rejected');
assert.equal(parseInfo('info depth 7 score cp NaN pv e2e4'), null);
assert.equal(parseInfo('info depth -1 score cp 5 pv e2e4'), null);
assert.equal(parseInfo('info string score cp 40 pv e2e4'), null);
assert.deepEqual(parseInfo('info depth 3 score mate 1 pv a7a8q invalid b7b8q').pv, ['a7a8q']);
assert.equal(parseInfo(info(6, 1, 20, 'e2e4')).depth, 6);
console.log('PASS coherent MultiPV, score bounds, history, time limits, cancellation, queue supersession, worker recovery, and UCI parsing');
