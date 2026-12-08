// Requires Chrome/Edge with --remote-debugging-port=9222 and the app served.
// Override CHESS_URL or CHROME_DEBUG_URL when using other ports.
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
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') errors.push(message.params.args.map(arg => arg.description || arg.value));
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
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const waitFor = async (expression) => {
    for (let i = 0; i < 200; i++) {
      if (await evaluate(expression)) return;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error('Timed out: ' + expression + '\n' + JSON.stringify({ errors, snapshot: await evaluate(`({ mode: document.body.dataset.mode, engine: document.querySelector('#engineStatus')?.textContent, speech: document.querySelector('#coachSpeech')?.textContent, study: document.querySelector('#coachStudy')?.outerHTML.slice(0,500), blocks: document.querySelector('#coachBlocks')?.textContent.slice(0,400) })`) }));
  };
  const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const loadFen = fen => evaluate(`document.querySelector('#fenIn').value = ${JSON.stringify(fen)}; document.querySelector('#loadFenBtn').click();`);
  const readyLesson = async () => {
    await new Promise(resolve => setTimeout(resolve, 250));
    await waitFor(`!document.querySelector('#coachStudy').classList.contains('hidden') && document.querySelector('#engineStatus').textContent === 'ready'`);
  };

  try {
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Network.enable');
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    await send('Page.navigate', { url: process.env.CHESS_URL || 'http://127.0.0.1:8080/' });
    await waitFor(`document.querySelectorAll('#board .square').length === 64`);
    await waitFor(`document.querySelector('#engineStatus').textContent !== 'loading…'`);
    await evaluate(`document.querySelector('#depth').value = '6'; document.querySelector('#depth').dispatchEvent(new Event('input'));`);
    await click('#analyzeBtn');
    await waitFor(`document.querySelectorAll('#lines .line').length === 3 && document.querySelector('#engineStatus').textContent === 'ready'`);
    const fen = await evaluate(`document.querySelector('#fenOut').value`);
    await click('#explainPositionBtn');
    await readyLesson();
    assert.equal(await evaluate('document.body.dataset.mode'), 'coach');
    assert.equal(await evaluate(`document.querySelectorAll('#coachVariations button').length`), 4);
    assert.equal(await evaluate(`document.querySelectorAll('#coachBlocks .coach-comparison').length`), 3);
    assert.equal(await evaluate(`document.querySelector('#coachCard').dataset.view`), 'idea');
    assert(await evaluate(`document.querySelector('#coachBlocks [data-lesson-section="idea"]').getClientRects().length > 0 && document.querySelector('.coach-comparison').getClientRects().length === 0`));
    await click('[data-lesson-view="compare"]');
    assert(await evaluate(`[...document.querySelectorAll('.coach-comparison')].every(el => el.getClientRects().length > 0) && document.querySelector('#coachStudy').getClientRects().length === 0`));
    await click('[data-lesson-view="explore"]');
    assert(await evaluate(`document.querySelector('#coachStudy').getClientRects().length > 0 && document.querySelector('#coachBlocks').getClientRects().length === 0`));
    assert.equal(await evaluate(`document.querySelectorAll('#coachStudyBoard .square').length`), 64);
    assert(await evaluate(`document.querySelector('#coachBlocks').textContent.includes('Read the position first')`));
    await click('#coachStudyNext');
    assert(await evaluate(`document.querySelector('#coachStudyStep').textContent.startsWith('Step 1')`));
    assert.equal(await evaluate(`document.querySelector('#fenOut').value`), fen, 'study must not alter live game');
    await click('#coachStudyNext');
    assert(await evaluate(`document.querySelector('#coachStudyNote').textContent.length > 80`));
    await click('#coachStudyPrev');
    assert(await evaluate(`document.querySelector('#coachStudyStep').textContent.startsWith('Step 1')`));
    await click('#coachVariations button:nth-child(2)');
    assert(await evaluate(`document.querySelector('#coachStudyStep').textContent.startsWith('Step 0')`));
    await click('#coachStudyMoves button:last-child');
    assert.equal(await evaluate(`document.querySelector('#coachStudyNext').disabled`), true);
    await click('[data-lesson-view="idea"]');
    await click('#coachQuestion summary');
    assert(await evaluate(`document.querySelector('#coachQuestion').open && document.querySelector('#coachQuestionAnswer').textContent.length > 60`));
    await click('.coach-chip[data-coach="mittens"]');
    assert.equal(await evaluate(`document.querySelector('#coachName').textContent`), 'Mittens');
    await click('.coach-chip[data-coach="hikaru"]');
    console.log('PASS Analyze → Coach, four choices, three comparisons, annotated replay, independent game state, question, persona');

    await click('[data-square="e2"]');
    await click('[data-square="e4"]');
    await readyLesson();
    assert(await evaluate(`document.querySelector('#coachSide').textContent.includes('White') && document.querySelector('#coachSpeech').textContent.includes('Opponent to move')`));
    assert(await evaluate(`document.querySelector('#coachPlayBtn').disabled && document.querySelector('#playBestBtn').disabled && document.querySelector('#arrows').children.length === 0`));
    assert.equal(await evaluate(`document.querySelectorAll('#lines .line').length`), 0);
    assert(await evaluate(`document.querySelector('#coachBlocks').textContent.includes('Your last move: e4') && document.querySelector('#coachBlocks').textContent.includes('Review your decision')`));
    assert.equal(await evaluate(`document.querySelectorAll('#coachVariations button').length`), 4);
    const beforeClick = await evaluate(`document.querySelector('#fenOut').value`);
    await click('#coachPlayBtn');
    assert.equal(await evaluate(`document.querySelector('#fenOut').value`), beforeClick);
    await click('#flipBtn');
    await readyLesson();
    assert(await evaluate(`document.querySelector('#coachSide').textContent.includes('Black') && !document.querySelector('#coachPlayBtn').disabled`));
    assert(await evaluate(`document.querySelector('#coachStudyMoves button:nth-child(2)').textContent.includes('1…')`));
    assert(!await evaluate(`document.querySelector('#coachBlocks').textContent.includes('Your last move: e4')`));
    await click('#flipBtn');
    await readyLesson();
    assert(await evaluate(`document.querySelector('#coachSpeech').textContent.includes('Opponent to move')`));
    await click('[data-square="e7"]');
    await click('[data-square="e5"]');
    await readyLesson();
    assert(!await evaluate(`document.querySelector('#coachSpeech').textContent.includes('Opponent to move')`));
    assert(!await evaluate(`document.querySelector('#coachBlocks').textContent.includes('Your last move: e5')`));
    await click('#prevBtn');
    await readyLesson();
    assert(await evaluate(`document.querySelector('#coachSpeech').textContent.includes('Opponent to move') && document.querySelector('#coachPlayBtn').disabled`));
    await click('#lastBtn');
    await readyLesson();
    assert(await evaluate(`!document.querySelector('#coachPlayBtn').disabled`));
    console.log('PASS White bottom, opponent-turn review, disabled opponent suggestions, Black bottom after flip, manual reply, history navigation');

    await click('[data-lesson-view="explore"]');
    for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1280, 900]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 941 });
      await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
      const layout = await evaluate(`(() => {
        const board = document.querySelector('#coachStudyBoard').getBoundingClientRect();
        return { overflow: document.documentElement.scrollWidth > innerWidth, boardWidth: board.width, boardHeight: board.height, buttonsFit: [...document.querySelectorAll('#coachVariations button, #coachStudyMoves button')].every(el => el.getBoundingClientRect().right <= innerWidth) };
      })()`);
      assert(!layout.overflow && layout.buttonsFit && Math.abs(layout.boardWidth - layout.boardHeight) < 1, JSON.stringify(layout));
      console.log(`PASS ${width}px coach lesson layout`);
      if (width === 390 && process.env.CHESS_SCREENSHOT_DIR) {
        await evaluate(`document.querySelector('#coachStudy').scrollIntoView({block:'start'});`);
        const image = await send('Page.captureScreenshot', { format: 'png' });
        require('node:fs').writeFileSync(require('node:path').join(process.env.CHESS_SCREENSHOT_DIR, 'chess-coach-study.png'), Buffer.from(image.data, 'base64'));
      }
    }

    // Reanalysis must complete and regenerate the lesson from current data.
    await click('#coachRefreshBtn');
    await readyLesson();
    await loadFen('2r3k1/8/8/5N2/8/8/8/4K3 w - - 0 1');
    await readyLesson();
    const tactical = await evaluate(`document.querySelector('#coachBlocks').textContent`);
    assert(tactical.includes('fork') && tactical.includes('king') && tactical.includes('rook'));
    // Low-depth MultiPV can rank several drawing moves equally. Inspect the
    // checking continuation itself instead of assuming it always ranks first.
    assert(await evaluate(`(() => {
      const check = [...document.querySelectorAll('#coachVariations button')].find(button => button.textContent.split(' · ')[0].includes('+'));
      if (!check) return false;
      check.click();
      return true;
    })()`), 'the tactical lesson includes a checking continuation');
    await click('#coachStudyNext');
    assert(await evaluate(`document.querySelector('#coachStudyNote').textContent.includes('check')`), await evaluate(`document.querySelector('#coachStudyNote').textContent`));
    await click('#coachPlayBtn');
    await readyLesson();
    assert(await evaluate(`document.querySelector('#coachBlocks').textContent.includes('Your last move')`));
    console.log('PASS real Stockfish king/rook fork, annotated check, played-move feedback, reanalysis');

    await loadFen('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1');
    await readyLesson();
    await click('#coachPlayBtn');
    await waitFor(`document.querySelector('#coachSpeech').textContent.includes('Checkmate')`);
    assert(await evaluate(`document.querySelector('#coachStudy').classList.contains('hidden')`));
    console.log('PASS checkmate explains the finish and clears old lesson');
    assert.deepEqual(errors, []);
    console.log('PASS no uncaught browser errors');
  } finally {
    ws.close();
    await fetch(`${debug}/json/close/${target.id}`);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
