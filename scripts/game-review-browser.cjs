// Game Review UI regression with real Stockfish through Chrome CDP.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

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
    for (let i = 0; i < 300; i++) {
      if (await evaluate(expression)) return;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error('Timed out: ' + expression);
  };
  const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const pgn = '[Event "Review regression"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 *';
  try {
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    await send('Page.enable');
    await send('Page.navigate', { url: process.env.CHESS_URL || 'http://127.0.0.1:8080/' });
    await waitFor(`document.querySelector('#engineStatus')?.textContent === 'ready'`);
    await evaluate(`document.querySelector('#autoAnalyze').checked=false; document.querySelector('#autoAnalyze').dispatchEvent(new Event('change')); document.querySelector('#pgnText').value=${JSON.stringify(pgn)}; document.querySelector('#importPgnBtn').click()`);
    assert.equal(await evaluate(`document.querySelectorAll('#moveList .move-san').length`), 6);
    assert.equal(await evaluate(`document.querySelector('#reviewBtn').disabled`), false);
    const positionBeforeCancel = await evaluate(`document.querySelector('#fenOut').value`);
    await click('#reviewBtn');
    assert.equal(await evaluate(`document.querySelector('#reviewBtn').textContent`), 'Cancel review');
    assert(await evaluate(`!document.querySelector('#reviewCard').classList.contains('hidden') && !document.querySelector('#reviewProgress').classList.contains('hidden')`));
    await click('#reviewBtn');
    await waitFor(`document.querySelector('#reviewBtn').textContent === 'Review game' && document.querySelector('#reviewProgress').classList.contains('hidden')`);
    assert.equal(await evaluate(`document.querySelector('#fenOut').value`), positionBeforeCancel);
    console.log('PASS review can be cancelled without changing game state');

    await click('#reviewBtn');
    await waitFor(`document.querySelector('#reviewStatus').textContent === '6 moves graded'`);
    assert.equal(await evaluate(`document.querySelectorAll('#reviewMoves .review-move').length`), 6);
    assert.equal(await evaluate(`document.querySelectorAll('#moveList .move-san[data-review-key]').length`), 6);
    assert(await evaluate(`document.querySelector('#reviewWhiteAccuracy').textContent.endsWith('%') && document.querySelector('#reviewBlackAccuracy').textContent.endsWith('%')`));
    assert(await evaluate(`document.querySelector('#reviewWhiteCounts .review-count span') && document.querySelector('#reviewBlackCounts .review-count span')`));
    const counts = await evaluate(`Array.from(document.querySelectorAll('#reviewWhiteCounts .review-count, #reviewBlackCounts .review-count')).reduce((n,b)=>n+Number(b.querySelector('span').textContent),0)`);
    assert.equal(counts, 6);
    assert(await evaluate(`document.querySelectorAll('#moveList .review-book').length >= 1`), 'opening moves are shown as book');
    console.log('PASS real Stockfish grades all moves, calculates both accuracy estimates, and marks opening moves');

    await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 740, deviceScaleFactor: 1, mobile: true });
    assert(await evaluate(`document.documentElement.scrollWidth <= innerWidth && getComputedStyle(document.querySelector('#reviewPlayers') || document.querySelector('.review-players')).gridTemplateColumns.split(' ').length === 1`));
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('.review-count')).minHeight`), '44px');
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('.review-move-button')).minHeight`), '44px');
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    console.log('PASS 320px review layout, no horizontal overflow, and 44px touch targets');

    const category = await evaluate(`document.querySelector('#reviewWhiteCounts [data-review-filter], #reviewBlackCounts [data-review-filter]')?.dataset.reviewFilter`);
    const categoryCount = await evaluate(`Number(document.querySelector('[data-review-filter="${category}"] span').textContent)`);
    await evaluate(`document.querySelector('[data-review-filter="${category}"]').focus(); document.activeElement.click()`);
    assert.equal(await evaluate(`document.querySelectorAll('#reviewMoves .review-move').length`), categoryCount);
    assert.equal(await evaluate(`document.querySelector('[data-review-filter="${category}"]').getAttribute('aria-pressed')`), 'true');
    assert.equal(await evaluate(`document.activeElement.dataset.reviewFilter`), category, 'filter retains keyboard focus after redraw');
    await click('#reviewClearFilter');
    assert.equal(await evaluate(`document.querySelectorAll('#reviewMoves .review-move').length`), 6);
    if (process.env.CHESS_SCREENSHOT_DIR) {
      await evaluate(`document.querySelector('#reviewCard').scrollIntoView({block:'start'})`);
      const image = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(process.env.CHESS_SCREENSHOT_DIR, 'chess-game-review.png'), Buffer.from(image.data, 'base64'));
    }
    const jumpPly = await evaluate(`Number(document.querySelector('#reviewMoves [data-ply]').dataset.ply)`);
    await click('#reviewMoves [data-ply]');
    assert.equal(await evaluate(`document.querySelector('#moveCount').textContent`), `${jumpPly} / 6`);
    assert.equal(await evaluate(`document.querySelectorAll('#reviewMoves .review-move').length`), 6);
    console.log('PASS category filters, pressed state, annotated move history, and jump-to-move');

    await click('[data-mode="coach"]');
    assert(await evaluate(`!document.querySelector('#reviewCard').classList.contains('hidden')`));
    await click('[data-mode="analyze"]');
    assert(await evaluate(`!document.querySelector('#reviewCard').classList.contains('hidden')`));
    await click('#lastBtn');
    await evaluate(`document.querySelector('[data-square="a2"]').click(); document.querySelector('[data-square="a3"]').click()`);
    assert(await evaluate(`document.querySelector('#reviewCard').classList.contains('hidden') && document.querySelectorAll('#moveList .move-san[data-review-key]').length === 0`));
    console.log('PASS changing the game clears stale review grades');

    const blackToMovePgn = '[Event "Black-to-move review"]\n[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 b - - 0 1"]\n\n1... Kd7 *';
    await evaluate(`document.querySelector('#pgnText').value=${JSON.stringify(blackToMovePgn)}; document.querySelector('#importPgnBtn').click()`);
    assert.equal(await evaluate(`document.querySelector('#fenOut').value.split(' ')[1]`), 'w');
    await click('#reviewBtn');
    await waitFor(`document.querySelector('#reviewStatus').textContent === '1 move graded'`);
    assert.equal(await evaluate(`document.querySelector('#reviewMoves .review-move-number').textContent`), '1…');
    assert(await evaluate(`document.querySelector('#reviewWhiteAccuracy').textContent === '—' && document.querySelector('#reviewBlackAccuracy').textContent.endsWith('%')`));
    assert.equal(await evaluate(`Array.from(document.querySelectorAll('#reviewBlackCounts .review-count')).reduce((n,b)=>n+Number(b.querySelector('span').textContent),0)`), 1);
    assert.equal(await evaluate(`Array.from(document.querySelectorAll('#reviewWhiteCounts .review-count')).reduce((n,b)=>n+Number(b.querySelector('span').textContent),0)`), 0);
    console.log('PASS custom FEN with Black to move, numbering, and one-sided accuracy/counts');

    const matePgn = '[Event "Mate review"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';
    await evaluate(`document.querySelector('#pgnText').value=${JSON.stringify(matePgn)}; document.querySelector('#importPgnBtn').click()`);
    const matePosition = await evaluate(`document.querySelector('#fenOut').value`);
    await click('#reviewBtn');
    await waitFor(`document.querySelector('#reviewStatus').textContent === '7 moves graded'`);
    assert(await evaluate(`document.querySelector('#moveList [data-ply="6"]').dataset.reviewKey === 'blunder'`), 'allowing mate is a blunder');
    assert(await evaluate(`document.querySelector('#moveList [data-ply="7"]').dataset.reviewKey === 'great'`), 'playing best forced mate is great');
    assert.equal(await evaluate(`document.querySelector('#fenOut').value`), matePosition);
    assert.equal(await evaluate(`document.querySelector('#reviewWhiteCounts [data-review-filter="brilliant"] span').textContent`), '0', 'ordinary mate is not a sacrifice');
    console.log('PASS real checkmate review, Black blunder, Great mating move, no false Brilliant, unchanged final position');

    const brilliantPgn = '[Event "Sacrifice review"]\n[SetUp "1"]\n[FEN "5r1k/6pp/7N/8/2Q5/8/8/6K1 w - - 0 1"]\n\n1. Qg8+ Rxg8 2. Nf7# 1-0';
    await evaluate(`document.querySelector('#pgnText').value=${JSON.stringify(brilliantPgn)}; document.querySelector('#importPgnBtn').click()`);
    await click('#reviewBtn');
    await waitFor(`document.querySelector('#reviewStatus').textContent === '3 moves graded'`);
    assert.equal(await evaluate(`document.querySelector('#moveList [data-ply="1"]').dataset.reviewKey`), 'brilliant');
    assert.equal(await evaluate(`document.querySelector('#reviewWhiteCounts [data-review-filter="brilliant"] span').textContent`), '1');
    console.log('PASS real Stockfish queen sacrifice receives Brilliant and updates White count');
    assert.deepEqual(errors, []);
    console.log('PASS review remains available across Analyze and Coach modes; no browser errors');
  } finally {
    ws.close();
    await fetch(`${debug}/json/close/${target.id}`);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
