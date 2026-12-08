// Serialized UCI searches. A stopped search must drain before the next starts.
export class StockfishEngine {
  constructor(url) {
    this.url = url;
    this.worker = null;
    this.handlers = new Set();
    this.queue = Promise.resolve();
    this.initializing = null;
    this.ready = false;
    this.searching = false;
    this.generation = 0;
    this.active = null;
  }

  async init() {
    if (this.ready) return;
    if (this.initializing) return this.initializing;
    this.initializing = this.initialize();
    try {
      await this.initializing;
    } finally {
      this.initializing = null;
    }
  }

  async initialize() {
    const worker = new Worker(this.url);
    this.worker = worker;
    worker.onmessage = ({ data }) => {
      if (this.worker !== worker) return;
      for (const handler of [...this.handlers]) handler(String(data));
    };
    worker.onerror = (event) => {
      event.preventDefault?.();
      if (this.worker !== worker) return;
      this.destroy(event.message || 'Stockfish worker failed');
    };
    try {
      const uciok = this.waitFor('uciok');
      this.send('uci');
      await uciok;
      // Single-threaded WASM also works on static hosts without isolation headers.
      const memory = globalThis.navigator?.deviceMemory || 4;
      this.send(`setoption name Hash value ${memory < 4 ? 16 : memory < 8 ? 32 : 64}`);
      this.send('setoption name Threads value 1');
      const readyok = this.waitFor('readyok');
      this.send('isready');
      await readyok;
      this.ready = true;
    } catch (error) {
      this.destroy(error.message);
      throw error;
    }
  }

  waitFor(expected, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.handlers.delete(handler);
        reject(new Error(`Stockfish did not acknowledge ${expected}`));
      }, timeoutMs);
      const handler = (line) => {
        if (line !== expected && !line.startsWith('__error__')) return;
        clearTimeout(timer);
        this.handlers.delete(handler);
        if (line.startsWith('__error__')) reject(new Error(line));
        else resolve(line);
      };
      this.handlers.add(handler);
    });
  }

  send(command) {
    this.worker?.postMessage(command);
  }

  stop() {
    // Invalidates queued work as well as the currently running search.
    this.generation += 1;
    this.active?.cancel();
  }

  enqueue(task) {
    const run = this.queue.then(task, task);
    this.queue = run.catch(() => {});
    return run;
  }

  search(fen, options = {}) {
    this.stop();
    const generation = this.generation;
    return this.enqueue(async () => {
      const empty = { best: null, ponder: null, lines: [], cancelled: true };
      if (generation !== this.generation) return empty;
      await this.init();
      if (generation !== this.generation) return empty;
      const { depth = 14, movetime = null, multipv = 1, skill = 20,
        onUpdate = null, timeoutMs = 45000, startFen = null, moves = [] } = options;
      const count = Math.max(1, Math.min(4, Math.trunc(multipv)));

      return new Promise((resolve, reject) => {
        this.searching = true;
        const rounds = new Map();
        let complete = [];
        let cancelled = false;
        let settled = false;
        let timer;
        let drainTimer;
        const finish = (best, ponder, error = null) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          clearTimeout(drainTimer);
          this.searching = false;
          this.active = null;
          this.handlers.delete(handler);
          if (error && !cancelled) reject(new Error(error));
          else resolve({ best: cancelled || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(best || '') ? null : best,
            ponder: ponder || null, lines: cancelled ? [] : complete, cancelled });
        };
        const stopAndDrain = () => {
          this.send('stop');
          if (!drainTimer) drainTimer = setTimeout(() => {
            // Never allow late bestmove messages to resolve another position.
            this.destroy('Stockfish did not stop in time');
          }, 1500);
        };
        this.active = { cancel: () => { cancelled = true; stopAndDrain(); } };
        const handler = (line) => {
          if (line.startsWith('__error__')) return finish(null, null, line);
          if (line.startsWith('bestmove ')) {
            const parts = line.split(/\s+/);
            return finish(parts[1], parts[2] === 'ponder' ? parts[3] : null);
          }
          if (cancelled) return;
          const info = parseInfo(line);
          if (!info || info.bound || info.multipv > count) return;
          if (!rounds.has(info.depth)) rounds.set(info.depth, new Map());
          const round = rounds.get(info.depth);
          round.set(info.multipv, info);
          const snapshot = Array.from({ length: count }, (_, i) => round.get(i + 1));
          if (snapshot.every(Boolean) && new Set(snapshot.map(item => item.pv[0])).size === count &&
              info.depth >= (complete[0]?.depth || 0)) {
            complete = snapshot;
            onUpdate?.({ depth: info.depth, lines: complete });
          }
          // Keep unfinished iterations plus the last two depths, bounded in memory.
          for (const d of rounds.keys()) if (d < info.depth - 2) rounds.delete(d);
        };
        this.handlers.add(handler);
        this.send(`setoption name Skill Level value ${Math.max(0, Math.min(20, skill ?? 20))}`);
        this.send(`setoption name MultiPV value ${count}`);
        this.send(startFen ? `position fen ${startFen}${moves.length ? ` moves ${moves.join(' ')}` : ''}` : `position fen ${fen}`);
        const limits = [`depth ${Math.max(1, Math.min(30, Math.trunc(depth)))}`];
        if (movetime) limits.push(`movetime ${Math.max(1, Math.trunc(movetime))}`);
        timer = setTimeout(stopAndDrain, timeoutMs);
        this.send(`go ${limits.join(' ')}`);
      });
    });
  }

  async newGame() {
    this.stop();
    return this.enqueue(async () => {
      if (!this.ready) return;
      this.send('ucinewgame');
      const readyok = this.waitFor('readyok');
      this.send('isready');
      await readyok;
    });
  }

  destroy(message) {
    this.worker?.terminate();
    this.worker = null;
    this.ready = false;
    for (const handler of [...this.handlers]) handler(`__error__ ${message}`);
  }

  quit() {
    this.stop();
    this.destroy('Stockfish closed');
  }
}

export function parseInfo(line) {
  if (!line.startsWith('info ')) return null;
  const tokens = line.trim().split(/\s+/);
  const info = { depth: 0, multipv: 1, score: null, pv: [], nodes: 0, bound: null };
  for (let i = 1; i < tokens.length; i++) {
    switch (tokens[i]) {
      case 'depth': case 'multipv': case 'nodes':
        info[tokens[i]] = Number(tokens[++i]);
        break;
      case 'score': {
        const type = tokens[++i];
        const value = Number(tokens[++i]);
        if ((type === 'cp' || type === 'mate') && Number.isFinite(value)) info.score = { type, value };
        break;
      }
      case 'lowerbound': case 'upperbound':
        info.bound = tokens[i];
        break;
      case 'pv':
        // Stop at the first invalid token; never splice a broken line together.
        for (const token of tokens.slice(i + 1)) {
          if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(token)) break;
          info.pv.push(token);
        }
        i = tokens.length;
        break;
      default: break;
    }
  }
  return info.score && info.pv.length && Number.isInteger(info.depth) && info.depth > 0 &&
    Number.isInteger(info.multipv) && info.multipv > 0 ? info : null;
}
