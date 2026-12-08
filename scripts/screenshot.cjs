const fs = require('fs');

const getJson = async (url) => (await fetch(url)).json();

async function main() {
  const out = process.argv[2] || 'shot.png';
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
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let id = 0;
  const pending = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const mid = ++id;
      pending.set(mid, resolve);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });

  const evalJs = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    return res.result?.result?.value;
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 1100,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send('Page.navigate', { url: 'http://localhost:8137/' });
  await new Promise((r) => setTimeout(r, 1500));

  for (let i = 0; i < 80; i++) {
    const status = await evalJs("document.querySelector('#engineStatus')?.textContent || ''");
    if (status === 'ready') break;
    await new Promise((r) => setTimeout(r, 250));
  }

  const click = (sel) => evalJs(`document.querySelector(${JSON.stringify(sel)})?.click()`);
  await click('.square[data-square="e2"]');
  await click('.square[data-square="e4"]');
  await new Promise((r) => setTimeout(r, 400));
  await click('.square[data-square="e7"]');
  await click('.square[data-square="e5"]');
  await click('.square[data-square="g1"]');
  await click('.square[data-square="f3"]');
  await new Promise((r) => setTimeout(r, 3500));

  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
  console.log('saved', out);
  ws.close();
}

main().catch((e) => {
  console.error('SCREENSHOT_FAILED', e);
  process.exit(1);
});
