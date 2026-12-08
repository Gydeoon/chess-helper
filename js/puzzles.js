// Verified forced-mate puzzles. Solutions are UCI move lists (user, reply, user, ...).
export const PUZZLES = [
  {
    name: 'Back-rank rook',
    theme: 'Back-rank mate',
    fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1',
    moves: ['a1a8'],
  },
  {
    name: "Scholar's mate",
    theme: 'Mate in 1',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 1',
    moves: ['f3f7'],
  },
  {
    name: 'Smothered mate',
    theme: 'Knight mate',
    fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
    moves: ['g5f7'],
  },
  {
    name: 'Queen back-rank',
    theme: 'Mate in 1',
    fen: '2k5/8/2K5/8/8/8/8/7Q w - - 0 1',
    moves: ['h1h8'],
  },
  {
    name: 'Queen d-file',
    theme: 'Mate in 1',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1',
    moves: ['d1d8'],
  },
  {
    name: 'Arabian mate',
    theme: 'Rook + knight',
    fen: '7k/8/5N2/8/8/8/8/6RK w - - 0 1',
    moves: ['g1g8'],
  },
  {
    name: 'Rook back-rank',
    theme: 'Mate in 1',
    fen: '6k1/5ppp/8/8/8/8/5PPP/1R4K1 w - - 0 1',
    moves: ['b1b8'],
  },
  {
    name: 'Bishop + queen',
    theme: 'Mate in 1',
    fen: '6k1/5ppp/8/8/8/8/5PPP/2BQ2K1 w - - 0 1',
    moves: ['d1d8'],
  },
  {
    name: 'Rook e-file',
    theme: 'Mate in 1',
    fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
    moves: ['e1e8'],
  },
  {
    name: 'Two-rook ladder',
    theme: 'Mate in 2',
    fen: '7k/8/8/8/8/8/8/RR5K w - - 0 1',
    moves: ['a1a7', 'h8g8', 'b1b8'],
  },
  {
    name: 'Rook ladder',
    theme: 'Mate in 2',
    fen: '6k1/8/6K1/8/8/8/8/7R w - - 0 1',
    moves: ['g6f6', 'g8f8', 'h1h8'],
  },
  {
    name: 'Queen + king',
    theme: 'Mate in 2',
    fen: '7k/8/6K1/8/8/8/8/6Q1 w - - 0 1',
    moves: ['g6f7', 'h8h7', 'g1g7'],
  },
];
