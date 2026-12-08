// Dev-only: verify candidate puzzle FENs and print forced mate lines.
import { Chess } from '../vendor/chess.js';

const uci = (m) => m.from + m.to + (m.promotion || '');

function mateIn1(g) {
  const res = [];
  for (const m of g.moves({ verbose: true })) {
    g.move(m);
    if (g.isCheckmate()) res.push(m);
    g.undo();
  }
  return res;
}

function mateIn2(g) {
  for (const m1 of g.moves({ verbose: true })) {
    g.move(m1);
    if (g.isCheckmate()) { g.undo(); continue; } // that's mate in 1
    const replies = g.moves({ verbose: true });
    let forced = replies.length > 0;
    let reply = null;
    for (const r of replies) {
      g.move(r);
      const next = mateIn1(g);
      g.undo();
      if (next.length === 0) { forced = false; break; }
      if (!reply) reply = { move: r, mates: next };
    }
    g.undo();
    if (forced) return { m1, reply };
  }
  return null;
}

const candidates = [
  ['back-rank rook', '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'],
  ["scholar's mate", 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 1'],
  ['smothered mate', '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1'],
  ['queen corner mate', '7k/8/6K1/8/8/8/8/6Q1 w - - 0 1'],
  ['queen back rank', '2k5/8/2K5/8/8/8/8/7Q w - - 0 1'],
  ['queen d-file', '6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1'],
  ['arabian mate', '7k/8/5N2/8/8/8/8/6RK w - - 0 1'],
  ['ladder m2 a', '7k/8/5K2/8/8/8/8/7R w - - 0 1'],
  ['ladder m2 b', '7k/8/8/8/8/8/8/RR5K w - - 0 1'],
  ['ladder m2 c', '6k1/8/6K1/8/8/8/8/7R w - - 0 1'],
  ['ladder m2 d', '7k/8/8/8/8/8/6K1/R7 w - - 0 1'],
  ['two bishops m2', '7k/8/5K2/8/8/8/8/2B1B3 w - - 0 1'],
  ['queen+king m2', '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1'],
];

for (const [name, fen] of candidates) {
  let g;
  try {
    g = new Chess(fen);
  } catch (e) {
    console.log(`${name}: INVALID FEN (${e.message})`);
    continue;
  }
  if (g.isCheckmate()) { console.log(`${name}: already mate`); continue; }
  if (g.isCheck()) { console.log(`${name}: side to move already in check (skip)`); continue; }
  const m1s = mateIn1(g);
  if (m1s.length) {
    console.log(`${name}: MATE IN 1 -> ${m1s.map(uci).join(', ')} | ${m1s.map((m) => m.san).join(', ')}`);
    continue;
  }
  const m2 = mateIn2(g);
  if (m2) {
    console.log(`${name}: MATE IN 2 -> ${m2.m1.san} (${uci(m2.m1)}), reply ${m2.reply.move.san} (${uci(m2.reply.move)}), mate ${m2.reply.mates.map((m) => m.san).join('/')}`);
    continue;
  }
  console.log(`${name}: no forced mate in 2`);
}
