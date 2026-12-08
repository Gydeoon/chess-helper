// Real Stockfish and UI regression. Requires a served app and Chrome CDP.
const assert = require('node:assert/strict');

async function main() {
  const debug = process.env.CHROME_DEBUG_URL || 'http://127.0.0.1:9222';
  const target = await (await fetch(`${debug}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') errors.push(message.params.args);
    if (!message.id) return;
    const handler = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) handler.reject(message.error);
    else handler.resolve(message.result);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const requestId = ++id;
    pending.set(requestId, { resolve, reject });
    ws.send(JSON.stringify({ id: requestId, method, params }));
  });
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const waitFor = async expression => {
    for (let i = 0; i < 250; i++) {
      if (await evaluate(expression)) return;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error('Timed out: ' + expression);
  };
  const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const move = async (from, to) => { await click(`[data-square="${from}"]`); await click(`[data-square="${to}"]`); };
  try {
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    await send('Page.enable');
    await send('Page.navigate', { url: process.env.CHESS_URL || 'http://127.0.0.1:8080/' });
    await waitFor(`document.querySelector('#engineStatus')?.textContent === 'ready'`);
    await click('[data-mode="puzzle"]');
    const engineResult = await evaluate(`(async () => {
      const { StockfishEngine } = await import('./js/engine.js');
      const { Chess } = await import('./vendor/chess.js');
      const engine = new StockfishEngine('vendor/stockfish/stockfish-19-lite-single.js');
      const results = {};
      try {
        const tacticalFen = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1';
        const tactical = await engine.search(tacticalFen, { depth: 10, multipv: 4 });
        const game = new Chess(tacticalFen);
        game.move({from:tactical.best.slice(0,2),to:tactical.best.slice(2,4)});
        results.mate = game.isCheckmate() && tactical.lines[0].score.type === 'mate';
        results.coherent = tactical.lines.length === 4 && new Set(tactical.lines.map(l => l.depth)).size === 1 && new Set(tactical.lines.map(l => l.pv[0])).size === 4;
        results.legal = tactical.lines.every(line => { const replay = new Chess(tacticalFen); try { for (const move of line.pv) replay.move({from:move.slice(0,2),to:move.slice(2,4),promotion:move[4]}); return true; } catch { return false; } });
        const forced = await engine.search('7k/8/6K1/8/8/8/8/R7 b - - 0 1', { depth: 8, multipv: 1 });
        results.single = forced.best === 'h8g8' && forced.lines.length === 1;
        const old = engine.search(new Chess().fen(), { depth: 22, multipv: 4 });
        const latest = engine.search(tacticalFen, { depth: 8, multipv: 1 });
        results.cancel = (await old).cancelled && !(await latest).cancelled;
        const timed = await engine.search(new Chess().fen(), {depth:22,movetime:300});
        results.timed = !!timed.best && timed.lines.length === 1;
        return results;
      } finally { engine.quit(); }
    })()`);
    assert(Object.values(engineResult).every(Boolean), JSON.stringify(engineResult));
    console.log('PASS real Stockfish mate, legal coherent MultiPV, single legal move, supersession, and time-bounded search');

    await evaluate(`document.querySelector('#puzzleSelect').value = '9'; document.querySelector('#puzzleSelect').dispatchEvent(new Event('change'))`);
    await move('b1', 'b7');
    await waitFor(`document.querySelector('#fenOut').value.includes('6k1/1R6')`);
    await move('a1', 'a8');
    assert(await evaluate(`document.querySelector('#puzzleFeedback').textContent.includes('Solved')`));
    console.log('PASS alternative ladder-mate solution accepted and continued through the defending reply');

    await click('[data-mode="play"]');
    await evaluate(`document.querySelector('#playLevel').value='7'; document.querySelector('#playLevel').dispatchEvent(new Event('change'))`);
    await move('e2', 'e4');
    await click('#firstBtn');
    assert(await evaluate(`document.querySelector('#fenOut').value.includes('PPPPPPPP/RNBQKBNR w')`));
    await click('#lastBtn');
    await waitFor(`document.querySelectorAll('#moveList .move-san').length === 2 && document.querySelector('#playStatus').textContent === 'Your move.'`);
    assert(await evaluate(`document.querySelector('#fenOut').value.split(' ')[1] === 'w'`));
    console.log('PASS engine reply cancels during history and resumes from the actual live position at Maximum strength');

    await click('[data-mode="analyze"]');
    await click('#resetBtn');
    await evaluate(`document.querySelector('#depth').value='6'; document.querySelector('#depth').dispatchEvent(new Event('input')); document.querySelector('#autoAnalyze').checked=false; document.querySelector('#autoAnalyze').dispatchEvent(new Event('change'))`);
    for (const [from, to] of [['g1','f3'],['g8','f6'],['f3','g1'],['f6','g8'],['g1','f3'],['g8','f6'],['f3','g1'],['f6','g8']]) await move(from,to);
    await click('#analyzeBtn');
    assert(await evaluate(`document.querySelector('#status').textContent.includes('repetition') && document.querySelector('#evalText').textContent === '0.00'`));
    await evaluate(`document.querySelector('#fenIn').value = 'R5k1/5ppp/8/8/8/8/8/6K1 b - - 1 1'; document.querySelector('#loadFenBtn').click(); document.querySelector('#analyzeBtn').click()`);
    assert.equal(await evaluate(`document.querySelector('#evalText').textContent`), '1–0');
    console.log('PASS threefold repetition draw and final checkmate evaluation');
    assert.deepEqual(errors, []);
    console.log('PASS no browser errors');
  } finally {
    ws.close();
    await fetch(`${debug}/json/close/${target.id}`);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
