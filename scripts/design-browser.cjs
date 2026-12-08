// Interaction and theme regression check. Requires Chrome remote debugging.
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
    for (let i = 0; i < 200; i++) {
      if (await evaluate(expression)) return;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error(`Timed out: ${expression}`);
  };
  const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const focus = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
  const key = async (name, code = name, modifiers = 0) => {
    const vk = { Enter: 13, Tab: 9, Escape: 27, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, ' ': 32 }[name];
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code, windowsVirtualKeyCode: vk, modifiers, text: name === 'Enter' ? '\r' : name === ' ' ? ' ' : undefined });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code, windowsVirtualKeyCode: vk, modifiers });
  };
  const load = fen => evaluate(`document.querySelector('#fenIn').value = ${JSON.stringify(fen)}; document.querySelector('#loadFenBtn').click()`);
  const screenshot = async name => {
    if (!process.env.CHESS_SCREENSHOT_DIR) return;
    await evaluate(`Promise.allSettled(document.getAnimations().filter(animation => Number.isFinite(animation.effect.getComputedTiming().endTime)).map(animation => animation.finished))`);
    const image = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(process.env.CHESS_SCREENSHOT_DIR, name), Buffer.from(image.data, 'base64'));
  };
  try {
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Network.enable');
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: process.env.CHESS_URL || 'http://127.0.0.1:8080/' });
    await waitFor(`document.querySelectorAll('#board button').length === 64 && document.querySelector('#engineStatus').textContent === 'ready'`);
    const cells = await evaluate(`[...document.querySelectorAll('#board .square')].map(el => { const box = el.getBoundingClientRect(); return { square: el.dataset.square, width: box.width, height: box.height }; })`);
    assert(cells.every(cell => Math.abs(cell.width - cell.height) < 1), JSON.stringify(cells.filter(cell => Math.abs(cell.width - cell.height) >= 1)));
    await click('#autoAnalyze');
    await send('Page.bringToFront');
    const initialFen = await evaluate(`document.querySelector('#fenOut').value`);
    assert(await evaluate(`document.querySelector('#topPlayer').dataset.color === 'b' && document.querySelector('#bottomPlayer').dataset.color === 'w' && document.querySelector('#bottomPlayer').dataset.turn === 'true'`));
    assert(await evaluate(`document.querySelector('#movesEmpty').getClientRects().length > 0 && document.querySelector('#moveList').getClientRects().length === 0`));
    await focus('#board [data-square="e2"]');
    await key('Enter');
    assert(await evaluate(`document.querySelector('#board [data-square="e2"]').getAttribute('aria-pressed') === 'true'`), JSON.stringify(await evaluate(`({ focus: document.activeElement.outerHTML, fen: document.querySelector('#fenOut').value })`)));
    await key('ArrowUp');
    await key('ArrowUp');
    assert.equal(await evaluate('document.activeElement.dataset.square'), 'e4');
    assert.equal(await evaluate(`document.querySelector('#fenOut').value`), initialFen, 'arrow navigation must not change the game');
    assert(await evaluate(`document.activeElement.matches(':focus-visible') && getComputedStyle(document.activeElement).outlineStyle !== 'none'`));
    await key(' ', 'Space');
    assert(await evaluate(`document.querySelector('#fenOut').value.includes('4P3')`));
    assert(await evaluate(`document.querySelector('#topPlayer').dataset.turn === 'true' && document.querySelector('#bottomPlayer').dataset.turn === 'false' && document.querySelector('#movesEmpty').classList.contains('hidden') && document.querySelector('#moveList [aria-current="step"]').textContent === 'e4'`));
    assert.equal(await evaluate(`document.querySelectorAll('#board button[tabindex="0"]').length`), 1);
    assert.equal(await evaluate(`document.querySelectorAll('#board svg.piece use').length`), 32, 'all pieces use vector artwork');
    await focus('#prevBtn');
    await key('ArrowLeft');
    assert.equal(await evaluate(`document.querySelector('#fenOut').value`), initialFen, 'history shortcut works outside board');
    await click('#flipBtn');
    assert(await evaluate(`document.querySelector('#bottomPlayer').dataset.color === 'b' && document.querySelector('#topPlayer').dataset.color === 'w'`));
    await focus('#board [data-square="e7"]');
    await key('ArrowUp');
    assert.equal(await evaluate('document.activeElement.dataset.square'), 'e6', 'navigation follows displayed orientation');
    await click('#flipBtn');
    console.log('PASS keyboard move e2–e4, visible focus, roving Tab stop, history, flipped board navigation');

    await evaluate(`document.querySelector('.import-card').open = true; document.querySelector('#fenIn').value = 'bad fen'`);
    await click('#loadFenBtn');
    assert(await evaluate(`document.querySelector('#fenIn').getAttribute('aria-invalid') === 'true' && !document.querySelector('#fenError').classList.contains('hidden') && document.activeElement.id === 'fenIn'`));
    assert.equal(await evaluate(`document.querySelector('#fenOut').value`), initialFen);
    await evaluate(`document.querySelector('#fenIn').dispatchEvent(new Event('input'))`);
    assert.equal(await evaluate(`document.querySelector('#fenIn').getAttribute('aria-invalid')`), 'false');
    await evaluate(`document.querySelector('#pgnText').value = '1. nonsense'`);
    await click('#importPgnBtn');
    assert(await evaluate(`document.querySelector('#pgnText').getAttribute('aria-invalid') === 'true' && !document.querySelector('#pgnError').classList.contains('hidden')`));
    assert.equal(await evaluate(`document.querySelector('#fenOut').value`), initialFen);
    console.log('PASS associated inline import errors, focus on invalid field, edit clears error, live position preserved');

    await load('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
    assert.equal(await evaluate(`document.querySelector('#bottomPlayer .player-material').textContent`), '+1');
    await focus('#board [data-square="a7"]');
    await key('Enter');
    await key('ArrowUp');
    await key('Enter');
    assert.equal(await evaluate('document.activeElement.getAttribute("aria-label")'), 'Promote to queen');
    assert(await evaluate(`document.querySelector('#board').inert && document.querySelector('.sidebar').inert`));
    await key('Tab', 'Tab', 8);
    assert.equal(await evaluate('document.activeElement.id'), 'promoCancel');
    await key('Tab');
    assert.equal(await evaluate('document.activeElement.getAttribute("aria-label")'), 'Promote to queen');
    await key('Escape');
    assert.equal(await evaluate('document.activeElement.dataset.square'), 'a8');
    assert(!await evaluate(`document.querySelector('#board').inert`));
    await key('Enter');
    await key('Enter');
    assert(await evaluate(`document.querySelector('#fenOut').value.startsWith('Q3k3')`));
    assert.equal(await evaluate(`document.querySelector('#bottomPlayer .player-material').textContent`), '+9');
    console.log('PASS keyboard promotion, inert background, Tab/Shift+Tab trap, Escape, focus restoration');

    await click('.mode-btn[data-mode="coach"]');
    await focus('#openingLibraryBtn');
    await key('Enter');
    assert.equal(await evaluate('document.activeElement.id'), 'openingSearch');
    await focus('#openingCloseBtn');
    await key('Tab', 'Tab', 8);
    assert.equal(await evaluate('document.activeElement.id'), 'openingLoadBtn');
    await key('Tab');
    assert.equal(await evaluate('document.activeElement.id'), 'openingCloseBtn');
    await evaluate(`document.querySelector('#openingSearch').value = 'zzzz-no-matches'; document.querySelector('#openingSearch').dispatchEvent(new Event('input'))`);
    assert(await evaluate(`document.querySelector('#openingList .empty-state').textContent.includes('No opening')`));
    assert.equal(await evaluate(`document.querySelector('#openingLoadBtn').disabled`), true, 'empty search cannot load a stale selection');
    await key('Escape');
    assert.equal(await evaluate('document.activeElement.id'), 'openingLibraryBtn');
    assert(!await evaluate(`document.querySelector('.app').inert`));
    console.log('PASS opening dialog focus trap, empty search, Escape, and return focus');

    const contrast = await evaluate(`(() => {
      const style = getComputedStyle(document.documentElement);
      const token = name => style.getPropertyValue('--color-' + name).trim();
      const lum = hex => {
        const values = hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        return values[0] * .2126 + values[1] * .7152 + values[2] * .0722;
      };
      const ratio = (a, b) => (Math.max(lum(token(a)), lum(token(b))) + .05) / (Math.min(lum(token(a)), lum(token(b))) + .05);
      const pairs = [];
      for (const surface of ['surface-canvas', 'surface-panel', 'surface-raised', 'surface-inset']) {
        for (const text of ['text-primary', 'text-secondary', 'text-muted', 'text-success', 'text-danger', 'text-warning']) pairs.push({ a: text, b: surface, min: 4.5, value: ratio(text, surface) });
        pairs.push({ a: 'focus', b: surface, min: 3, value: ratio('focus', surface) });
      }
      for (const surface of ['accent', 'accent-hover', 'accent-pressed']) pairs.push({ a: 'text-on-accent', b: surface, min: 4.5, value: ratio('text-on-accent', surface) });
      for (const surface of ['surface-raised', 'surface-inset']) pairs.push({ a: 'border-control', b: surface, min: 3, value: ratio('border-control', surface) });
      for (const square of ['light', 'dark']) {
        pairs.push({ a: 'board-coordinate-' + square, b: 'board-' + square, min: 4.5, value: ratio('board-coordinate-' + square, 'board-' + square) });
        pairs.push({ a: 'board-focus', b: 'board-' + square, min: 3, value: ratio('board-focus', 'board-' + square) });
      }
      return pairs;
    })()`);
    assert.deepEqual(contrast.filter(pair => pair.value < pair.min), []);
    assert(await evaluate(`getComputedStyle(document.querySelector('.btn')).transitionDuration.split(',').every(value => value.trim() === '0.16s')`));
    console.log(`PASS ${contrast.length} semantic contrast pairs: text ≥4.5:1, controls/focus ≥3:1`);
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    assert(await evaluate(`getComputedStyle(document.querySelector('.btn')).transitionDuration === '0s' && getComputedStyle(document.querySelector('.avatar')).animationName === 'none'`));
    await load(initialFen);
    assert(await evaluate(`document.querySelector('#board [data-square="e2"]').click(); document.querySelector('#board [data-square="e4"]').click(); document.querySelector('#board [data-square="e4"] svg').getAnimations().length === 0`));
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
    await focus('#board [data-square="e1"]');
    await key('ArrowRight');
    assert(await evaluate(`getComputedStyle(document.activeElement).outlineStyle !== 'none' && getComputedStyle(document.activeElement).forcedColorAdjust === 'none'`));
    await send('Emulation.setEmulatedMedia', { features: [] });
    console.log('PASS reduced motion and forced-colors board focus');

    await click('.mode-btn[data-mode="analyze"]');
    await click('#resetBtn');
    await evaluate(`document.querySelector('.import-card').open = false; document.querySelector('#depth').value = '6'; document.querySelector('#depth').dispatchEvent(new Event('input'));`);
    assert(await evaluate(`document.querySelector('#analyzeBtn').click(); document.querySelector('#engineCard').getAttribute('aria-busy') === 'true'`));
    await waitFor(`document.querySelector('#engineStatus').textContent === 'ready'`);
    assert.equal(await evaluate(`document.querySelector('#engineCard').getAttribute('aria-busy')`), 'false');
    const evaluation = await evaluate(`({ score: document.querySelector('.line.best .line-score').textContent, bar: document.querySelector('#evalText').textContent, chance: parseFloat(document.querySelector('.line.best .line-prob').textContent), fill: parseFloat(document.querySelector('#evalFill').style.height) })`);
    assert.equal(evaluation.bar, evaluation.score);
    assert.equal(evaluation.fill, evaluation.chance, 'White share agrees with analysis probability');
    await click('#flipBtn');
    assert(await evaluate(`document.querySelector('#evalbar').classList.contains('flipped') && Math.abs(document.querySelector('#evalFill').getBoundingClientRect().top - document.querySelector('#evalbar').getBoundingClientRect().top - 1) < 1`));
    assert.equal(await evaluate(`document.querySelector('#evalText').textContent`), evaluation.bar, 'flipping preserves White evaluation sign');
    await click('#flipBtn');
    assert(await evaluate(`document.querySelector('.line.best .line-move').textContent === document.querySelector('.line.best .pv-move').textContent && document.querySelector('#playBestBtn').textContent.includes(document.querySelector('.line.best .line-move').textContent)`));
    await waitFor(`!document.querySelector('#toast').classList.contains('show')`);
    await evaluate('window.scrollTo(0, 0)');
    await screenshot('chess-design-desktop.png');
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await screenshot('chess-design-mobile-board.png');
    assert(await evaluate(`(() => { const label = document.querySelector('#evalText'); const bar = document.querySelector('#evalbar').getBoundingClientRect(); const board = document.querySelector('#board').getBoundingClientRect(); return label.scrollWidth <= label.clientWidth && Math.abs(bar.height - board.height) < 1; })()`), 'evaluation fits the rail and stays aligned with the board');
    await evaluate(`document.querySelector('#engineCard').scrollIntoView({block:'start'})`);
    await screenshot('chess-design-mobile-analysis.png');
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await click('#explainPositionBtn');
    await waitFor(`document.querySelectorAll('#coachVariations button').length === 4`);
    assert.equal(await evaluate(`document.querySelector('#bottomPlayer .player-caption').textContent`), 'Your side · coaching');
    await click('[data-lesson-view="compare"]');
    assert.equal(await evaluate(`document.querySelectorAll('.coach-comparison[open]').length`), 1, 'compare initially expands one alternative');
    await evaluate(`document.querySelectorAll('.coach-comparison')[1].querySelector('summary').click()`);
    assert.equal(await evaluate(`document.querySelectorAll('.coach-comparison[open]').length`), 1, 'comparison accordion shows one explanation at a time');
    await click('#coachRefreshBtn');
    await waitFor(`document.querySelector('#engineStatus').textContent === 'ready'`);
    assert.equal(await evaluate(`document.querySelector('#coachCard').dataset.view`), 'compare', 'reanalysis keeps lesson view');
    await click('[data-lesson-view="idea"]');
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await evaluate(`document.querySelector('#coachCard').scrollIntoView({block:'start'});`);
    await screenshot('chess-design-mobile-coach.png');
    await click('[data-lesson-view="compare"]');
    await screenshot('chess-design-mobile-compare.png');
    await click('[data-lesson-view="explore"]');
    await screenshot('chess-design-mobile-explore.png');
    assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`), true);
    console.log('PASS actual loading/ready states and final desktop/mobile layouts');
    assert.deepEqual(errors, []);
    console.log('PASS no uncaught browser errors');
  } finally {
    ws.close();
    await fetch(`${debug}/json/close/${target.id}`);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
