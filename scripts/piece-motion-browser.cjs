// Real mouse/touch input through Chrome CDP; app served on CHESS_URL.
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
      await new Promise(resolve => setTimeout(resolve, 75));
    }
    throw new Error('Timed out: ' + expression);
  };
  const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const load = fen => evaluate(`document.querySelector('#fenIn').value = ${JSON.stringify(fen)}; document.querySelector('#loadFenBtn').click()`);
  const center = square => evaluate(`(() => { const r = document.querySelector('#board [data-square="${square}"]').getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
  const mouse = (type, point) => send('Input.dispatchMouseEvent', { type, ...point, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: type === 'mouseMoved' ? 0 : 1 });
  const settle = () => evaluate(`Promise.allSettled(document.getAnimations().filter(a => Number.isFinite(a.effect.getComputedTiming().endTime)).map(a => a.finished))`);
  const drag = async (from, to, inspect = null) => {
    await mouse('mousePressed', await center(from));
    if (inspect) assert(await evaluate(`Boolean(document.querySelector('.piece-drag')) && document.querySelector('#board').classList.contains('is-dragging')`));
    await mouse('mouseMoved', await center(to));
    await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
    if (inspect) await inspect();
    await mouse('mouseReleased', await center(to));
  };
  const initial = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  try {
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: process.env.CHESS_URL || 'http://127.0.0.1:8080/' });
    await waitFor(`document.querySelector('#engineStatus')?.textContent === 'ready'`);
    await click('#autoAnalyze');
    await evaluate(`document.documentElement.style.setProperty('--motion-duration-piece','600ms')`);
    await evaluate(`window.__pointerProbe=[]; ['pointerdown','pointermove','pointerup','pointercancel'].forEach(type => document.querySelector('#board').addEventListener(type, e => window.__pointerProbe.push({type,pointerId:e.pointerId,target:e.target.closest?.('.square')?.dataset.square}), true));`);
    await drag('e2', 'e4', async () => {
      assert(await evaluate(`document.querySelector('#board').classList.contains('is-dragging') && document.querySelector('[data-square="e2"]').classList.contains('is-drag-origin') && document.querySelector('[data-square="e4"]').classList.contains('drop-target')`));
      assert(await evaluate(`(() => { const g=document.querySelector('.piece-drag').getBoundingClientRect(), s=document.querySelector('[data-square="e4"]').getBoundingClientRect(); return Math.abs(g.x+g.width/2-s.x-s.width/2)<1 && Math.abs(g.y+g.height/2-s.y-s.height/2)<1; })()`));
      assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-square="e2"] .piece')).opacity`), '0.18');
      if (process.env.CHESS_SCREENSHOT_DIR) {
        const image = await send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(process.env.CHESS_SCREENSHOT_DIR, 'chess-piece-lift.png'), Buffer.from(image.data, 'base64'));
      }
    });
    assert(await evaluate(`document.querySelector('#fenOut').value.includes('4P3') && !document.querySelector('.piece-drag') && document.querySelector('[data-square="e4"] .piece').getAnimations().length === 1`));
    await settle();
    assert.equal(await evaluate(`document.querySelectorAll('#board .piece').length`), 32);
    console.log('PASS pointer-centered lifted piece, origin ghost, legal target, snap from release, and no duplicated move');

    await load(initial);
    await click('[data-square="e2"]');
    assert.equal(await evaluate(`document.querySelector('[data-square="e2"]').getAttribute('aria-pressed')`), 'true', 'plain mouse click still selects');
    await click('[data-square="e4"]');
    assert(await evaluate(`document.querySelector('#fenOut').value.includes('4P3')`), 'click-to-move still commits');

    await load(initial);
    await drag('e2', 'e5');
    await settle();
    assert.equal(await evaluate(`document.querySelector('#fenOut').value`), initial);
    assert(await evaluate(`!document.querySelector('.piece-drag') && getComputedStyle(document.querySelector('[data-square="e2"] .piece')).visibility === 'visible'`));
    await mouse('mousePressed', await center('d2'));
    await mouse('mouseMoved', {x:10,y:10});
    await mouse('mouseReleased', {x:10,y:10});
    await settle();
    assert.equal(await evaluate(`document.querySelector('#fenOut').value`), initial);
    await mouse('mousePressed', await center('g1'));
    await send('Input.dispatchKeyEvent', {type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    await send('Input.dispatchKeyEvent', {type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    await mouse('mouseReleased', await center('f3'));
    assert(await evaluate(`!document.querySelector('.piece-drag') && !document.querySelector('#board').classList.contains('is-dragging')`));
    console.log('PASS illegal drop, off-board drop, Escape, and source restoration');

    await load('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    await evaluate(`document.querySelector('[data-square="e1"]').click(); document.querySelector('[data-square="g1"]').click();`);
    assert(await evaluate(`document.querySelector('[data-square="g1"] .piece').getAnimations().length === 1 && document.querySelector('[data-square="f1"] .piece').getAnimations().length === 1`));
    await settle();
    await click('#prevBtn');
    assert(await evaluate(`document.querySelector('[data-square="e1"] .piece').getAnimations().length === 1 && document.querySelector('[data-square="h1"] .piece').getAnimations().length === 1`));
    await settle();
    await load('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1');
    await evaluate(`document.querySelector('[data-square="e4"]').click(); document.querySelector('[data-square="d5"]').click();`);
    assert.equal(await evaluate(`document.querySelectorAll('.piece-captured').length`), 1);
    await settle();
    assert.equal(await evaluate(`document.querySelectorAll('.piece-captured').length`), 0);
    await load('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
    await evaluate(`document.querySelector('[data-square="e5"]').click(); document.querySelector('[data-square="d6"]').click();`);
    assert(await evaluate(`document.querySelector('[data-square="d5"] .piece-captured') !== null`));
    await settle();
    console.log('PASS simultaneous castling and undo animation, ordinary capture fade, and en passant');

    await load(initial);
    await click('#flipBtn');
    await drag('g1','f3');
    await settle();
    assert(await evaluate(`document.querySelector('[data-square="f3"] [data-piece="wn"]') !== null`));
    await click('#flipBtn');
    await load('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
    await drag('a7', 'a8');
    assert(await evaluate(`!document.querySelector('#promotion').classList.contains('hidden') && !document.querySelector('.piece-drag')`));
    await click('#promoChoices button');
    await settle();
    assert(await evaluate(`document.querySelector('[data-square="a8"] [data-piece="wq"]') !== null`));
    console.log('PASS flipped-board drag and promotion dialog');

    await load(initial);
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    await evaluate('window.scrollTo(0,0)');
    const touch = (type, point) => send('Input.dispatchTouchEvent', {type,touchPoints:point ? [{...point,id:1,radiusX:2,radiusY:2,force:1}] : []});
    const start = await center('e2');
    await touch('touchStart', start);
    await touch('touchEnd');
    assert.equal(await evaluate(`document.querySelector('[data-square="e2"]').getAttribute('aria-pressed')`), 'true');
    await touch('touchStart', await center('e2'));
    await touch('touchMove', await center('e4'));
    assert(await evaluate(`document.querySelector('.piece-drag') !== null`));
    await touch('touchEnd');
    await settle();
    assert(await evaluate(`document.querySelector('#fenOut').value.includes('4P3') && !document.querySelector('.piece-drag')`));
    await load(initial);
    const scrollStart = await center('e4');
    await touch('touchStart', scrollStart);
    await touch('touchMove', {x:scrollStart.x,y:scrollStart.y-90});
    await touch('touchMove', {x:scrollStart.x,y:scrollStart.y-150});
    await touch('touchEnd');
    await waitFor('window.scrollY > 0');
    console.log('PASS touch tap-select, drag selected piece, and scroll from unselected board');

    await send('Emulation.setEmulatedMedia', {features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await load(initial);
    await evaluate(`document.querySelector('[data-square="e2"]').click(); document.querySelector('[data-square="e4"]').click();`);
    assert.equal(await evaluate(`document.querySelector('#board').getAnimations({subtree:true}).length`), 0);
    assert.deepEqual(errors, []);
    console.log('PASS reduced motion and no browser exceptions');
  } finally {
    ws.close();
    await fetch(`${debug}/json/close/${target.id}`);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
