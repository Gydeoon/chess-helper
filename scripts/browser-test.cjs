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
  await send('Page.navigate', { url: 'http://localhost:8137/' });
  await new Promise((r) => setTimeout(r, 1200));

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

  const snap = () =>
    evalJs(`(() => ({
      status: document.querySelector('#status')?.textContent,
      fen: document.querySelector('#fenOut')?.value,
      pieces: document.querySelectorAll('.piece').length,
      moves: document.querySelectorAll('#moveList .move-san').length,
      lines: document.querySelectorAll('#lines .line').length,
      evalText: document.querySelector('#evalText')?.textContent,
      engine: document.querySelector('#engineStatus')?.textContent,
      play: document.querySelector('#playStatus')?.textContent,
      puzzle: document.querySelector('#puzzleFeedback')?.textContent,
    }))()`);

  const click = (selector) =>
    evalJs(
      `(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return 'missing'; el.click(); return 'ok'; })()`
    );

  const clickSquare = (sq) => click(`.square[data-square="${sq}"]`);

  const log = async (label) => console.log(label, JSON.stringify(await snap()));

  // Wait for engine, then use a fast depth for testing.
  await waitFor("document.querySelector('#engineStatus')?.textContent === 'ready'", 30000);
  await evalJs(`(() => {
    const d = document.querySelector('#depth');
    d.value = '6';
    d.dispatchEvent(new Event('input', { bubbles: true }));
    d.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await log('INITIAL');

  // 1. Make a move, let analysis finish, then play the engine's suggestion.
  await clickSquare('e2');
  await clickSquare('e4');
  await waitFor("document.querySelectorAll('#moveList .move-san').length === 1");
  await new Promise((r) => setTimeout(r, 350));
  await waitFor("document.querySelector('#engineStatus')?.textContent === 'ready'", 20000);
  await log('AFTER_E4');
  console.log(
    'LINES_UI',
    JSON.stringify(
      await evalJs(`(() => [...document.querySelectorAll('#lines .line')].map((el) => ({
        best: el.classList.contains('best'),
        score: el.querySelector('.line-score')?.textContent,
        prob: el.querySelector('.line-prob')?.textContent,
        delta: el.querySelector('.line-delta')?.textContent ?? null,
        pv: el.querySelector('.line-pv')?.textContent?.slice(0, 24),
        fill: el.style.getPropertyValue('--prob'),
      })))()`)
    )
  );

  await click('#playBestBtn');
  await waitFor("document.querySelectorAll('#moveList .move-san').length === 2", 5000);
  await log('AFTER_PLAY_BEST');

  // 2. Navigation.
  await click('#firstBtn');
  await new Promise((r) => setTimeout(r, 250));
  await log('AT_START');
  await click('#lastBtn');
  await new Promise((r) => setTimeout(r, 250));

  // 3. Promotion via FEN.
  await evalJs(`(() => {
    const input = document.querySelector('#fenIn');
    input.value = '8/4P3/8/8/8/8/8/k6K w - - 0 1';
    document.querySelector('#loadFenBtn').click();
  })()`);
  await new Promise((r) => setTimeout(r, 300));
  await clickSquare('e7');
  await clickSquare('e8');
  const promoVisible = await evalJs(
    "!document.querySelector('#promotion').classList.contains('hidden')"
  );
  console.log('PROMO_OVERLAY', promoVisible);
  await click('#promoChoices .promo-piece');
  await new Promise((r) => setTimeout(r, 300));
  await log('AFTER_PROMOTION');

  // 4. PGN import.
  await evalJs(`(() => {
    document.querySelector('#pgnText').value = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6';
    document.querySelector('#importPgnBtn').click();
  })()`);
  await new Promise((r) => setTimeout(r, 400));
  await log('AFTER_PGN');
  await click('#exportPgnBtn');
  console.log(
    'PGN_EXPORT',
    JSON.stringify((await evalJs("document.querySelector('#pgnText').value")).slice(0, 90))
  );

  // 5. Play as Black: engine should move first.
  await click('.mode-btn[data-mode="play"]');
  await new Promise((r) => setTimeout(r, 300));
  await evalJs(`(() => {
    const s = document.querySelector('#playSide');
    s.value = 'b';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  const engineMoved = await waitFor(
    "document.querySelectorAll('#moveList .move-san').length >= 1",
    20000
  );
  console.log('PLAY_AS_BLACK_ENGINE_MOVED', engineMoved);
  await log('PLAY_AS_BLACK');
  console.log(
    'EVALBAR_BLACK',
    JSON.stringify(
      await evalJs(`(() => {
        const bar = document.querySelector('#evalbar');
        const fill = document.querySelector('#evalFill');
        const cs = getComputedStyle(fill);
        return { flipped: bar.classList.contains('flipped'), top: cs.top, bottom: cs.bottom, title: bar.title };
      })()`)
    )
  );
  await click('#flipBtn');
  await new Promise((r) => setTimeout(r, 150));
  console.log(
    'EVALBAR_MANUAL_FLIP',
    JSON.stringify(
      await evalJs(`(() => {
        const bar = document.querySelector('#evalbar');
        const fill = document.querySelector('#evalFill');
        const cs = getComputedStyle(fill);
        return { flipped: bar.classList.contains('flipped'), top: cs.top, bottom: cs.bottom, title: bar.title };
      })()`)
    )
  );
  await click('#flipBtn');
  await new Promise((r) => setTimeout(r, 150));
  await clickSquare('e7');
  await clickSquare('e5');
  const engineReplied = await waitFor(
    "document.querySelectorAll('#moveList .move-san').length >= 3",
    20000
  );
  console.log('PLAY_AS_BLACK_ENGINE_REPLIED', engineReplied);
  await log('AFTER_BLACK_MOVE');

  // 6. Puzzle: load, hint, solve.
  await click('.mode-btn[data-mode="puzzle"]');
  await new Promise((r) => setTimeout(r, 500));
  await log('PUZZLE');

  // Wrong-but-legal move should flash without changing the position.
  await clickSquare('a1');
  await clickSquare('a7');
  await new Promise((r) => setTimeout(r, 120));
  console.log(
    'PUZZLE_WRONG',
    JSON.stringify(
      await evalJs(`(() => ({
        wrong: document.querySelectorAll('.square.wrong').length,
        feedback: document.querySelector('#puzzleFeedback')?.textContent,
        fen: document.querySelector('#fenOut')?.value,
      }))()`)
    )
  );
  await new Promise((r) => setTimeout(r, 700));

  await click('#hintBtn');
  await new Promise((r) => setTimeout(r, 250));
  console.log(
    'PUZZLE_HINT',
    JSON.stringify(
      await evalJs(`(() => ({
        feedback: document.querySelector('#puzzleFeedback')?.textContent,
        arrows: document.querySelectorAll('#arrows line').length,
      }))()`)
    )
  );
  await clickSquare('a1');
  await clickSquare('a8');
  await waitFor("document.querySelector('#puzzleFeedback')?.textContent.includes('Solved')", 5000);
  await log('PUZZLE_SOLVED');

  // 7. Mate-in-2 puzzle: let "Solution" play the whole line.
  await evalJs(`(() => {
    const s = document.querySelector('#puzzleSelect');
    s.value = '9';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await new Promise((r) => setTimeout(r, 300));
  await click('#solutionBtn');
  await waitFor("document.querySelector('#puzzleFeedback')?.textContent.includes('Solved')", 10000);
  await log('PUZZLE_SOLUTION_M2');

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

  ws.close();
}

main().catch((error) => {
  console.error('TEST_FAILED', error);
  process.exit(1);
});
