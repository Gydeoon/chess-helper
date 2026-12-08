// Focused check: engine suggestion panel should stay put (and show win
// percentages) while a depth-18 search runs on an open, near-equal position.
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
    if (res.result?.exceptionDetails) throw new Error(JSON.stringify(res.result.exceptionDetails));
    return res.result?.result?.value;
  };

  const waitFor = async (expression, timeoutMs = 30000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (await evalJs(expression)) return true;
      await new Promise((r) => setTimeout(r, 150));
    }
    return false;
  };

  await waitFor("document.querySelector('#engineStatus')?.textContent === 'ready'");
  await evalJs(`(() => {
    const d = document.querySelector('#depth');
    d.value = '18';
    d.dispatchEvent(new Event('input', { bubbles: true }));
    d.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector('#analyzeBtn').click();
  })()`);

  const samples = [];
  const started = Date.now();
  while (Date.now() - started < 7000) {
    const sample = await evalJs(`(() => ({
      pv: document.querySelector('#lines .line.best .line-pv')?.textContent || '',
      depth: document.querySelector('#engineDepth')?.textContent || '',
      probs: [...document.querySelectorAll('#lines .line-prob')].map((el) => el.textContent),
      status: document.querySelector('#engineStatus')?.textContent || '',
    }))()`);
    samples.push({ t: Date.now() - started, ...sample });
    if (sample.status === 'ready' && Date.now() - started > 1500) break;
    await new Promise((r) => setTimeout(r, 100));
  }

  const distinct = [...new Set(samples.map((s) => s.pv))];
  const transitions = samples.filter(
    (s, i) => i > 0 && s.pv !== samples[i - 1].pv
  );

  console.log('SAMPLES', samples.length);
  console.log('DISTINCT_BEST_MOVES', JSON.stringify(distinct));
  console.log(
    'TRANSITIONS',
    JSON.stringify(transitions.slice(0, 12).map((s) => ({ t: s.t, pv: s.pv, depth: s.depth })))
  );

  const last = samples[samples.length - 1];
  const probs = last.probs.map((p) => Number.parseFloat(p));
  console.log('FINAL', JSON.stringify({ depth: last.depth, probs: last.probs, pv: last.pv }));
  console.log(
    'PROBS_DESCENDING',
    probs.length === 3 && probs.every((p, i) => i === 0 || p <= probs[i - 1] + 0.05)
  );
  console.log(
    'DELTA_VISIBLE',
    await evalJs("document.querySelectorAll('#lines .line-delta').length === 2")
  );
  console.log(
    'LEAD_VISIBLE',
    await evalJs("document.querySelector('#lines .line.best .line-lead')?.textContent?.startsWith('+')")
  );
  console.log(
    'BEST_TAG',
    await evalJs("document.querySelector('#lines .line.best .line-tag')?.textContent === '★'")
  );

  const errors = events.filter(
    (e) =>
      e.method === 'Runtime.exceptionThrown' ||
      (e.method === 'Log.entryAdded' && e.params.entry.level === 'error')
  );
  console.log(
    'ERRORS',
    JSON.stringify(
      errors.map(
        (e) =>
          e.params?.entry?.text ||
          e.params?.exceptionDetails?.exception?.description ||
          e.method
      )
    )
  );

  ws.close();
}

main().catch((error) => {
  console.error('STABILITY_FAILED', error);
  process.exit(1);
});
