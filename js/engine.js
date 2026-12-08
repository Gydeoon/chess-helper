// Thin wrapper around a Stockfish Web Worker speaking UCI.
export class StockfishEngine {
  constructor(url) {
    this.url = url;
    this.worker = null;
    this.handlers = new Set();
    this.queue = Promise.resolve();
    this.ready = false;
    this.searching = false;
  }

  async init() {
    if (this.worker) return;
    this.worker = new Worker(this.url);
    this.worker.onmessage = (event) => {
      const line = typeof event.data === 'string' ? event.data : String(event.data);
      for (const handler of [...this.handlers]) handler(line);
    };
    this.worker.onerror = (event) => {
      const message = `__error__ ${event.message || 'worker error'}`;
      for (const handler of [...this.handlers]) handler(message);
    };

    const uciok = this.waitFor((line) => line === 'uciok');
    this.worker.postMessage('uci');
    await uciok;

    const readyok = this.waitFor((line) => line === 'readyok');
    this.worker.postMessage('isready');
    await readyok;

    this.ready = true;
  }

  waitFor(predicate) {
    return new Promise((resolve) => {
      const handler = (line) => {
        if (predicate(line)) {
          this.handlers.delete(handler);
          resolve(line);
        }
      };
      this.handlers.add(handler);
    });
  }

  send(command) {
    this.worker?.postMessage(command);
  }

  stop() {
    if (this.worker && this.searching) this.send('stop');
  }

  enqueue(task) {
    const run = this.queue.then(task, task);
    this.queue = run.catch(() => {});
    return run;
  }

  /**
   * Search a FEN. Returns { best, ponder, lines }.
   * lines: [{ multipv, depth, score: {type:'cp'|'mate', value}, pv: [uci] }]
   */
  search(fen, options = {}) {
    const {
      depth = 14,
      movetime = null,
      multipv = 1,
      skill = null,
      onUpdate = null,
      timeoutMs = 45000,
    } = options;

    this.stop();

    return this.enqueue(
      () =>
        new Promise((resolve) => {
          if (!this.ready || !this.worker) {
            resolve({ best: null, ponder: null, lines: [] });
            return;
          }

          this.searching = true;
          const lines = new Map();
          let settled = false;
          let timer = null;

          const finish = (best, ponder) => {
            if (settled) return;
            settled = true;
            this.searching = false;
            this.handlers.delete(handler);
            if (timer) clearTimeout(timer);
            resolve({
              best: best && best !== '(none)' ? best : null,
              ponder: ponder || null,
              lines: [...lines.values()].sort((a, b) => a.multipv - b.multipv),
            });
          };

          const handler = (line) => {
            if (line.startsWith('info') && line.includes(' pv ')) {
              const info = parseInfo(line);
              if (!info) return;
              lines.set(info.multipv, info);
              if (onUpdate) {
                onUpdate({
                  depth: info.depth,
                  lines: [...lines.values()].sort((a, b) => a.multipv - b.multipv),
                });
              }
              return;
            }
            if (line.startsWith('bestmove')) {
              const parts = line.split(/\s+/);
              const best = parts[1];
              const ponder = parts[2] === 'ponder' ? parts[3] : null;
              finish(best, ponder);
              return;
            }
            if (line.startsWith('__error__')) {
              finish(null, null);
            }
          };

          this.handlers.add(handler);
          this.send(`setoption name Skill Level value ${skill == null ? 20 : skill}`);
          this.send(`setoption name MultiPV value ${multipv}`);
          this.send(`position fen ${fen}`);
          this.send(movetime ? `go movetime ${movetime}` : `go depth ${depth}`);

          timer = setTimeout(() => {
            this.send('stop');
            setTimeout(() => {
              const first = [...lines.values()].sort((a, b) => a.multipv - b.multipv)[0];
              finish(first?.pv?.[0] ?? null, null);
            }, 500);
          }, timeoutMs);
        })
    );
  }

  async newGame() {
    this.stop();
    return this.enqueue(async () => {
      if (!this.ready || !this.worker) return;
      this.send('ucinewgame');
      const readyok = this.waitFor((line) => line === 'readyok');
      this.send('isready');
      await readyok;
    });
  }

  quit() {
    try {
      this.send('quit');
      this.worker?.terminate();
    } catch {
      /* ignore */
    }
    this.worker = null;
    this.ready = false;
    this.searching = false;
  }
}

export function parseInfo(line) {
  const tokens = line.split(/\s+/);
  const info = { depth: 0, multipv: 1, score: null, pv: [], nodes: 0 };

  for (let i = 0; i < tokens.length; i++) {
    switch (tokens[i]) {
      case 'depth':
        info.depth = Number(tokens[++i]) || 0;
        break;
      case 'multipv':
        info.multipv = Number(tokens[++i]) || 1;
        break;
      case 'nodes':
        info.nodes = Number(tokens[++i]) || 0;
        break;
      case 'score': {
        const type = tokens[++i];
        const value = Number(tokens[++i]);
        if (type === 'cp' || type === 'mate') info.score = { type, value };
        break;
      }
      case 'pv':
        info.pv = tokens
          .slice(i + 1)
          .filter((token) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(token));
        i = tokens.length;
        break;
      default:
        break;
    }
  }

  return info.pv.length ? info : null;
}
