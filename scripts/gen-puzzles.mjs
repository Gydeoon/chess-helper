// Dev-only: emit the final puzzle table with verified forced lines.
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

const puzzles = [
  { name: 'Back-rank rook', fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1' },
  { name: "Scholar's mate", fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 1' },
  { name: 'Smothered mate', fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1' },
  { name: 'Queen back-rank', fen: '2k5/8/2K5/8/8/8/8/7Q w - - 0 1' },
  { name: 'Queen d-file', fen: '6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1' },
  { name: 'Arabian mate', fen: '7k/8/5N2/8/8/8/8/6RK w - - 0 1' },
  { name: 'Rook back-rank', fen: '6k1/5ppp/8/8/8/8/5PPP/1R4K1 w - - 0 1' },
  { name: 'Bishop + queen', fen: '6k1/5ppp/8/8/8/8/5PPP/2BQ2K1 w - - 0 1' },
  { name: 'Rook e-file', fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1' },
  { name: 'Two-rook ladder', fen: '7k/8/8/8/8/8/8/RR5K w - - 0 1', mateIn2: true },
  { name: 'Rook ladder', fen: '6k1/8/6K1/8/8/8/8/7R w - - 0 1', mateIn2: true },
  { name: 'Queen + king', fen: '7k/8/6K1/8/8/8/8/6Q1 w - - 0 1', mateIn2: true },
];

const out = [];
for (const p of puzzles) {
  const g = new Chess(p.fen);
  const m1s = mateIn1(g);
  if (m1s.length) {
    out.push({ name: p.name, fen: p.fen, moves: [uci(m1s[0])] });
    continue;
  }
  // find a mate-in-2 line
  let found = null;
  outer: for (const m1 of g.moves({ verbose: true })) {
    g.move(m1);
    if (g.isCheckmate()) { g.undo(); continue; }
    const replies = g.moves({ verbose: true });
    if (!replies.length) { g.undo(); continue; }
    for (const r of replies) {
      g.move(r);
      const mates = mateIn1(g);
      if (mates.length) { found = { m1, r, mate: mates[0] }; g.undo(); break outer; }
      g.undo();
    }
    g.undo();
  }
  if (!found) { console.log('NO LINE', p.name); continue; }
  out.push({ name: p.name, fen: p.fen, moves: [uci(found.m1), uci(found.r), uci(found.mate)] });
}

console.log(JSON.stringify(out, null, 2));
