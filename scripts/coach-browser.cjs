const fs = require('fs');
const os = require('os');
const path = require('path');

const shotPath = (name) => path.join(os.tmpdir(), name);
const getJson = async (url) => (await fetch(url)).json();

async function main() {
  let targets;
  for (let i = 0; i < 60; i++) {
    try {
      targets = await getJson('http://127.0.0.1:9222/json');
      if (targets.some((t) => t.type === 'page')) break;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  const page = targets.find((t) => t.type === 'page');
  if (!page) throw new Error('no page target');

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else if (msg.method) {
      events.push(msg);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const mid = ++id;
      pending.set(mid, resolve);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });

  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 1200,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send('Page.navigate', { url: 'http://localhost:8137/' });
  await new Promise((r) => setTimeout(r, 1400));

  const evalJs = async (expression) => {
    const res = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.result?.exceptionDetails) {
      throw new Error(JSON.stringify(res.result.exceptionDetails));
    }
    return res.result?.result?.value;
  };

  const waitFor = async (expression, timeoutMs = 20000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (await evalJs(expression)) return true;
      await new Promise((r) => setTimeout(r, 200));
    }
    return false;
  };

  let failures = 0;
  const ok = (condition, label, detail = '') => {
    if (!condition) failures += 1;
    console.log(condition ? 'ok  ' : 'FAIL', label, detail);
  };
  const click = (selector) =>
    evalJs(
      `(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return 'missing'; el.click(); return 'ok'; })()`
    );
  const clickSquare = (sq) => click(`.square[data-square="${sq}"]`);

  // Start from a clean profile so the default persona is meaningful.
  await evalJs("localStorage.removeItem('chess-coach-persona')");
  await send('Page.reload');
  await new Promise((r) => setTimeout(r, 1400));

  await waitFor("document.querySelector('#engineStatus')?.textContent === 'ready'", 40000);
  await evalJs(`(() => {
    const d = document.querySelector('#depth');
    d.value = '6';
    d.dispatchEvent(new Event('input', { bubbles: true }));
    d.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);

  // Load a Najdorf position through the PGN importer.
  await evalJs(`(() => {
    document.querySelector('#pgnText').value =
      '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6';
    document.querySelector('#importPgnBtn').click();
  })()`);
  const pgnLoaded = await waitFor("document.querySelectorAll('#moveList .move-san').length === 10", 5000);
  ok(pgnLoaded, 'Najdorf PGN imported (10 plies)');

  // Switch to Coach.
  await click('.mode-btn[data-mode="coach"]');
  await new Promise((r) => setTimeout(r, 400));
  const coachVisible = await evalJs(
    "!document.querySelector('#coachCard').classList.contains('hidden') && !document.querySelector('#openingCard').classList.contains('hidden')"
  );
  ok(coachVisible, 'Coach and Opening cards are visible');

  const detected = await waitFor(
    "document.querySelector('#openingName')?.textContent.includes('Najdorf')",
    15000
  );
  ok(detected, 'Najdorf detected from move history');

  const blocksReady = await waitFor(
    "document.querySelectorAll('#coachBlocks .coach-block').length >= 3",
    30000
  );
  ok(blocksReady, 'coach explanation blocks rendered');

  const snapshot = await evalJs(`(() => ({
    name: document.querySelector('#coachName')?.textContent,
    avatar: document.querySelector('#coachAvatar')?.textContent,
    speech: document.querySelector('#coachSpeech')?.textContent,
    blocks: [...document.querySelectorAll('#coachBlocks .coach-block')].map((el) => ({
      title: el.querySelector('.cb-title')?.textContent,
      text: el.querySelector('.cb-text')?.textContent?.slice(0, 80),
    })),
    plans: document.querySelectorAll('#openingPlans .opening-plan').length,
    eco: document.querySelector('#openingEco')?.textContent,
  }))()`);
  console.log('COACH_SNAPSHOT', JSON.stringify(snapshot));
  ok(snapshot.name === 'Coach Hikaru', 'Hikaru is the default persona');
  ok(snapshot.blocks.some((b) => b.title?.includes('Najdorf')), 'opening block names the Najdorf');
  ok(snapshot.blocks.some((b) => b.title === 'Plan'), 'plan block present');
  ok(snapshot.plans === 2, 'white and black plans present');
  ok(snapshot.eco === 'B90', `ECO shown (got ${snapshot.eco})`);

  // Persona switcher.
  await click('.coach-chip[data-coach="mittens"]');
  const mittens = await waitFor(
    "document.querySelector('#coachName')?.textContent === 'Mittens'",
    5000
  );
  ok(mittens, 'persona switch to Mittens');

  // Play a move inside Coach mode and check that it is judged.
  await clickSquare('c1');
  await clickSquare('e3');
  const moved = await waitFor("document.querySelectorAll('#moveList .move-san').length === 11", 5000);
  ok(moved, 'coach-mode move accepted (Be3)');
  const verdict = await waitFor(
    "document.querySelector('#coachBlocks')?.textContent.includes('Your last move')",
    30000
  );
  ok(verdict, 'coach evaluates the move just played');
  const verdictTitle = await evalJs(
    "document.querySelector('#coachBlocks .coach-block .cb-title')?.textContent"
  );
  console.log('VERDICT_TITLE', verdictTitle);

  // Opening library modal.
  await click('#openingLibraryBtn');
  const modalOpen = await waitFor(
    "!document.querySelector('#openingModal').classList.contains('hidden')",
    5000
  );
  ok(modalOpen, 'opening library opens');
  await evalJs(`(() => {
    const input = document.querySelector('#openingSearch');
    input.value = 'dragon';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await new Promise((r) => setTimeout(r, 250));
  const searchCount = await evalJs(
    "document.querySelectorAll('#openingList button').length"
  );
  ok(searchCount >= 2, `library search finds Dragon lines (${searchCount})`);

  await click('#openingList button');
  const detail = await evalJs(
    "document.querySelector('#openingDetail h3')?.textContent"
  );
  ok(/Dragon/i.test(detail || ''), `library detail shows a Dragon line (${detail})`);

  const modalShot = await send('Page.captureScreenshot', { format: 'png' });
  if (modalShot.result?.data) {
    fs.writeFileSync(shotPath('coach-modal.png'), Buffer.from(modalShot.result.data, 'base64'));
  }

  await click('#openingLoadBtn');
  const modalClosed = await waitFor(
    "document.querySelector('#openingModal').classList.contains('hidden')",
    5000
  );
  ok(modalClosed, 'library closes after loading');
  const dragonDetected = await waitFor(
    "document.querySelector('#openingName')?.textContent.includes('Dragon')",
    15000
  );
  ok(dragonDetected, 'loaded library line is detected by the coach');
  const plies = await evalJs("document.querySelectorAll('#moveList .move-san').length");
  ok(plies >= 8, `loaded line has moves (${plies})`);

  // Wait for the coach to finish analysing the loaded line, then screenshot.
  const loadedBlocks = await waitFor(
    "document.querySelectorAll('#coachBlocks .coach-block').length >= 3",
    30000
  );
  ok(loadedBlocks, 'coach explains the loaded line');
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  if (shot.result?.data) {
    fs.writeFileSync(shotPath('coach-shot.png'), Buffer.from(shot.result.data, 'base64'));
  }

  const errors = events.filter(
    (e) =>
      e.method === 'Runtime.exceptionThrown' ||
      (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') ||
      (e.method === 'Runtime.consoleAPICalled' &&
        (e.params.type === 'error' || e.params.type === 'warning'))
  );
  console.log(
    'ERRORS',
    JSON.stringify(
      errors.map(
        (e) =>
          e.params?.entry?.text ||
          e.params?.exceptionDetails?.exception?.description ||
          e.params?.exceptionDetails?.text ||
          (e.params?.args || []).map((a) => a.value ?? a.description).join(' ') ||
          e.method
      )
    )
  );
  ok(errors.length === 0, 'no console errors');

  console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL COACH BROWSER TESTS PASSED');
  ws.close();
  process.exit(failures ? 1 : 0);
}

main().catch((error) => {
  console.error('TEST_FAILED', error);
  process.exit(1);
});
