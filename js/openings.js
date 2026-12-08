// Curated opening library for the Coach tab.
//
// Lines are matched by position as well as SAN, including transpositions.
//
// tags: "e4" (White's 1.e4 repertoire), "sicilian" (Black's 1...c5 systems),
//       "d4" (1.d4 / Indian defences)

import { Chess } from '../vendor/chess.js';

export const OPENINGS = [
  /* ---------------------------------------------------------------- */
  /* 1.e4 — White repertoire                                          */
  /* ---------------------------------------------------------------- */
  {
    id: 'italian',
    eco: 'C50',
    name: 'Italian Game',
    side: 'w',
    tags: ['e4'],
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
    summary:
      'The oldest and friendliest 1.e4 opening: White develops the bishop to its most active diagonal and aims straight at f7.',
    white:
      'Develop Nf3 and Bc4, castle quickly, then build the centre with c3 and d4 (or d3 and a slow build-up). Target f7 with Ng5 or Bxf7+ tricks.',
    black:
      'Play ...Nf6 and ...Bc5 or ...Be7, castle, then hit the centre with ...d5 or ...d6 plus ...Na5 to trade off the strong bishop.',
    ideas: [
      'Bc4 + c3 + d4 gives White a big pawn centre',
      'The f7 square is the weak point; watch for Ng5 and Bxf7+ motifs',
      'Black often plays ...Na5 to trade the c4-bishop',
    ],
    trap:
      'Do not grab the e5 pawn with Nxe5?? — ...Nxe5 wins the knight back and White loses the initiative.',
  },
  {
    id: 'ruy-lopez',
    eco: 'C60',
    name: 'Ruy Lopez (Spanish Game)',
    side: 'w',
    tags: ['e4'],
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
    summary:
      'White pressures the knight that defends e5, asking Black a long-term question about the centre and the bishop pair.',
    white:
      'Keep the tension: castle, play Re1 and c3, then choose between d4 (open centre) or a slow manoeuvring game with d3 and Nbd2.',
    black:
      'Break the pressure with ...a6 and ...b5, or play the solid ...d6 and ...Be7. Fight for the centre with ...d5 when it is safe.',
    ideas: [
      'Bb5 pins/pressures the c6-knight, indirect pressure on e5',
      'White often trades the bishop with Bxc6 to damage Black’s pawns',
      'Black’s ...a6/...b5 expansion gains space on the queenside',
    ],
    trap:
      'The Noah’s Ark trap: Black’s ...c5 and ...c4 can trap the b3-bishop if White retreats carelessly.',
  },
  {
    id: 'scotch',
    eco: 'C45',
    name: 'Scotch Game',
    side: 'w',
    tags: ['e4'],
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'],
    summary:
      'White immediately opens the centre. Direct, principled and much less theoretical than the Ruy Lopez.',
    white:
      'Recapture on d4, develop the bishops actively, castle and use the open centre for piece play. Watch for ...Qh4+ tricks.',
    black:
      'Play ...exd4 and choose between ...Bc5 (classical, active) or ...Nf6 (Mieses). Develop quickly and castle before opening lines.',
    ideas: [
      'White gets fast development and an open d-file',
      'Black must be careful about the pin on the d4-knight',
      'The Mieses ...Nf6 line often leads to sharp, forcing play',
    ],
    trap:
      'After 4.Nxd4, ...Qh4?! is a cheap trick: White has Nf5 or Nb5 ideas and Black’s queen runs into trouble.',
  },
  {
    id: 'vienna',
    eco: 'C25',
    name: 'Vienna Game',
    side: 'w',
    tags: ['e4'],
    moves: ['e4', 'e5', 'Nc3'],
    summary:
      'White develops the knight first, keeping the f-pawn flexible for a later f4 attack — a favourite of attacking players.',
    white:
      'Play f4 at the right moment, develop Bc4 and Nf3, and attack on the kingside. If Black is solid, switch to a quiet d3 setup.',
    black:
      'Play ...Nf6, ...Nc6 and ...d5 to strike the centre. Avoid grabbing pawns if it opens the f-file against your king.',
    ideas: [
      'f4 gives White a kingside space advantage and open lines',
      'Bc4 + Qe2 + f4 is the classic attacking setup',
      'Black’s best antidote is often an early ...d5',
    ],
    trap:
      'The Frankenstein–Dracula variation (3...Nxe4?!) is wild — Black grabs a pawn but gives White a huge attack.',
  },
  {
    id: 'kings-gambit',
    eco: 'C30',
    name: 'King’s Gambit',
    side: 'w',
    tags: ['e4'],
    moves: ['e4', 'e5', 'f4'],
    summary:
      'The romantic gambit: White offers the f-pawn for a huge centre and open lines against Black’s king.',
    white:
      'Accept the open f-file, develop Nf3 and Bc4, castle and attack. If Black holds, aim for a favourable endgame with the extra centre.',
    black:
      'Accept with ...exf4, then defend accurately with ...g5 and ...Nf6, or decline with the solid ...Bc5 (Classical) / ...d5 (Falkbeer).',
    ideas: [
      'White gets e4 + d4 and the f-file after castling',
      'Black’s ...g5 holds the extra pawn but weakens the kingside',
      'Both sides must know theory — this is not a quiet opening',
    ],
    trap:
      'The Bishop’s Gambit: 3.Bc4?! is tempting but ...Qh4+! turns the tables if White is careless.',
  },
  {
    id: 'four-knights',
    eco: 'C47',
    name: 'Four Knights Game',
    side: 'w',
    tags: ['e4'],
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3', 'Nf6'],
    summary:
      'Both sides develop all four knights symmetrically. Solid, classical and easy to learn.',
    white:
      'Choose between the quiet Bb5 (symmetrical) and the sharp Scotch Four Knights with d4. Develop, castle and fight for the centre.',
    black:
      'Mirror White’s development, then decide between ...Bb4, ...Bc5 or ...d5. Do not drift into a worse endgame.',
    ideas: [
      'Great opening for learning classical development',
      'The Scotch Four Knights (4.d4) is the sharpest try',
      'Symmetry means small mistakes are punished slowly',
    ],
    trap:
      'The Halloween Gambit (4.Nxe5?!) is fun but unsound against accurate play — not recommended for serious games.',
  },
  {
    id: 'french',
    eco: 'C00',
    name: 'French Defense',
    side: 'b',
    tags: ['e4'],
    moves: ['e4', 'e6'],
    summary:
      'Black builds a solid pawn chain and counterattacks the centre with ...d5. Strategically rich and very reliable.',
    white:
      'Take space with e5, support the centre with d4 and pieces, and attack the kingside where Black is often cramped. Watch the c8-bishop.',
    black:
      'Strike with ...d5 and ...c5, trade the bad c8-bishop via ...b6/...Ba6, and attack White’s pawn chain with ...f6 when ready.',
    ideas: [
      'Black’s plan: ...d5, ...c5, pressure on the d4-pawn',
      'White’s plan: e5, kingside space, use the open c-file after ...c5',
      'The “bad” French bishop is Black’s main long-term problem',
    ],
    trap:
      'The Winawer poison-pawn line (3...Bb4 4.e5 c5 5.a3 Bxc3+ 6.bxc3) gives White a big centre — know the theory.',
  },
  {
    id: 'caro-kann',
    eco: 'B10',
    name: 'Caro-Kann Defense',
    side: 'b',
    tags: ['e4'],
    moves: ['e4', 'c6'],
    summary:
      'Black prepares ...d5 with pawn support, keeping a healthy structure and a good bishop — the solid cousin of the French.',
    white:
      'Keep a space edge with e5 or exchange on d5, develop naturally and use the slightly better centre. Attack the kingside in the advance lines.',
    black:
      'Play ...d5 and ...dxe4, develop the c8-bishop to f5/g4 before ...e6, and aim for a comfortable, slightly cramped but solid game.',
    ideas: [
      'Black avoids the bad bishop problem of the French',
      'The Advance Variation (3.e5) gives White space but Black hits with ...c5',
      'Black’s structure usually stays healthy into the endgame',
    ],
    trap:
      'The Panov Attack (3.exd5 cxd5 4.c4) gives White an isolated-queen-pawn position with active pieces.',
  },
  {
    id: 'pirc',
    eco: 'B07',
    name: 'Pirc Defense',
    side: 'b',
    tags: ['e4'],
    moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6'],
    summary:
      'Black hands White the big centre and prepares to attack it with ...Bg7, ...c5 and piece pressure.',
    white:
      'Build a strong centre with e4/d4, develop and attack before Black finishes the kingside fianchetto. The Austrian Attack (f4) is dangerous.',
    black:
      'Play ...Bg7, ...0-0, ...c5 and ...Nc6, hitting d4 and the centre. Do not allow a free kingside attack without counterplay.',
    ideas: [
      'Black attacks the centre from the flanks',
      'White’s Austrian Attack (f4) is the main theoretical test',
      'Black must time ...e5 or ...c5 well',
    ],
    trap:
      'Grabbing the centre with ...Nxe4 too early often loses a piece to Qd3 or Re1 tactics.',
  },
  {
    id: 'modern',
    eco: 'B06',
    name: 'Modern Defense',
    side: 'b',
    tags: ['e4'],
    moves: ['e4', 'g6', 'd4', 'Bg7'],
    summary:
      'A flexible hypermodern defence: Black lets White build the centre, then chips away at it with ...c5, ...d6 and ...Nf6.',
    white:
      'Take space with e4/d4 and develop. Be ready to meet ...c5 with d5 or dxc5, and watch for ...e5 hitting the centre.',
    black:
      'Fianchetto, castle, then strike with ...c5 or ...e5. Keep the position flexible and avoid early pawn weaknesses.',
    ideas: [
      'Black can transpose to Pirc or King’s Indian structures',
      'The g7-bishop is the long-term weapon',
      'White often tries a big space advantage with f4/a4',
    ],
    trap:
      'If Black plays ...e5 too soon, White’s d5 push can bury the g7-bishop.',
  },
  {
    id: 'alekhine',
    eco: 'B02',
    name: 'Alekhine Defense',
    side: 'b',
    tags: ['e4'],
    moves: ['e4', 'Nf6'],
    summary:
      'Black provokes White’s pawns forward, then attacks the overextended centre — provocative and double-edged.',
    white:
      'Push the pawns with e5 and d4, build a big centre and punish the wandering knight. Do not overextend carelessly.',
    black:
      'Hit the centre with ...d6 and ...c5, use the knight to harass pawns, and aim for a comfortable counterattacking game.',
    ideas: [
      'Black wants White’s centre to become a target',
      'White’s Four Pawns Attack (c4 + f4) is the sharpest try',
      'The knight often goes to d5 or g4 hunting pawns',
    ],
    trap:
      'The chasing line e5 Nd5 c4 Nb6 d4 d6 f4 dxe5 fxe5 gives White a huge centre — Black must know the theory.',
  },
  {
    id: 'scandinavian',
    eco: 'B01',
    name: 'Scandinavian Defense',
    side: 'b',
    tags: ['e4'],
    moves: ['e4', 'd5'],
    summary:
      'Black immediately challenges the e4-pawn and gets a clear, easy-to-learn structure at the cost of a tempo.',
    white:
      'Take on d5, develop quickly and use the extra tempo. Watch for ...Qa5+ and ...Qxd5 ideas; hit the queen with Nc3/Bd2.',
    black:
      'Recapture with the queen (active but exposed) or the knight (solid). Develop, castle and use the half-open d-file.',
    ideas: [
      'Simple and low-theory — great for beginners',
      'The queen on d5 is active but can become a target',
      'Black often gets a solid, slightly passive game',
    ],
    trap:
      'The “Blackburne” line: ...Qxd5 and ...Qa5+ can pick up a pawn if White is careless with Nc3.',
  },
  {
    id: 'danish',
    eco: 'C21',
    name: 'Danish Gambit',
    side: 'w',
    tags: ['e4'],
    moves: ['e4', 'e5', 'd4', 'exd4', 'c3'],
    summary:
      'White offers one or two pawns for fast development and dangerous open lines — a pure attacking gambit.',
    white:
      'Recapture and offer the c3-pawn, then develop Bc4 and Bb2 with rapid pressure on f7 and the black king. Attack before Black consolidates.',
    black:
      'Accept carefully or return material at the right moment. Develop, castle, and trade pieces to blunt the attack — the extra pawns matter in the endgame.',
    ideas: [
      'White gets two powerful bishops and quick development',
      'Black should often give back one pawn to finish development',
      'If White’s attack fizzles, the extra pawns win',
    ],
    trap:
      'Accepting both pawns with ...cxb2? lets Bxb2 hit a1 and Black’s kingside becomes very loose.',
  },

  /* ---------------------------------------------------------------- */
  /* Sicilian Defence — Black repertoire                              */
  /* ---------------------------------------------------------------- */
  {
    id: 'sicilian',
    eco: 'B20',
    name: 'Sicilian Defense',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5'],
    summary:
      'Black answers 1.e4 with a flank pawn, unbalancing the game immediately: Black gets the c-file and queenside play, White gets the centre and kingside space.',
    white:
      'Open the centre with d4 (Open Sicilian), or choose a quieter system (Alapin, Closed, Rossolimo) to avoid deep theory. Attack on the kingside.',
    black:
      'Trade the c-pawn for White’s d-pawn, then use the half-open c-file and queenside majority. The systems differ wildly — pick one and learn it well.',
    ideas: [
      'The most popular and combative reply to 1.e4',
      'Black’s plan: pressure the centre and attack on the queenside',
      'White’s plan: use the centre and kingside space',
    ],
    trap:
      'Do not play ...cxd4 too early and then waste time — development matters more than an extra pawn in the Open Sicilian.',
  },
  {
    id: 'sicilian-open',
    eco: 'B20',
    name: 'Sicilian: Open Variation',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3'],
    summary:
      'The main starting point of Sicilian theory: White opens the centre, Black develops and the game splits into many named systems.',
    white:
      'Develop the pieces, castle and attack with f4/e5 or g4 in the sharp systems. Keep the king safe before pushing pawns.',
    black:
      'Choose a system: Najdorf (...a6), Dragon (...g6), Classical (...Nc6), Scheveningen (...e6) or Sveshnikov. Each has its own plans.',
    ideas: [
      'The half-open c-file is Black’s main source of play',
      'White often castles long and attacks on the kingside',
      'Theory goes very deep — pick one system to specialise in',
    ],
    trap:
      'The “Sicilian trap” 1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6?? 6.Bg5! wins material — do not play ...a6 blindly.',
  },
  {
    id: 'najdorf',
    eco: 'B90',
    name: 'Sicilian: Najdorf Variation',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'],
    summary:
      'The most popular Sicilian line at the top level. ...a6 controls b5, prepares ...e5 and keeps every option open.',
    white:
      'Choose between the English Attack (Be3, f3, Qd2, 0-0-0), the Bg5 lines or the quiet Be2/0-0 plans. Aim for a kingside attack.',
    black:
      'Play ...e5 or ...e6, develop the queenside and counter on the c-file. The ...a6/...b5 expansion and rook lifts are typical.',
    ideas: [
      'Deepest theory in all of chess — pick a variation and study it',
      'Black often castles kingside then attacks on the queenside',
      'White’s English Attack is the modern main line',
    ],
    trap:
      'In the Bg5 lines, Black must watch for Bxf6/...gxf6 structures and the Nf5/d5 tactics that follow.',
  },
  {
    id: 'dragon',
    eco: 'B70',
    name: 'Sicilian: Dragon Variation',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'],
    summary:
      'Black fianchettoes the bishop on g7 — a long-range monster that stares straight at White’s queenside. Dynamic and sharp.',
    white:
      'The Yugoslav Attack (Be3, f3, Qd2, 0-0-0, Bh6) is the critical test: attack the king before Black’s g7-bishop wakes up.',
    black:
      'Play ...Bg7, ...0-0, ...Nc6 and ...Rc8, then counterattack on the c-file and with ...b5. Timing is everything.',
    ideas: [
      'Black’s g7-bishop is worth a rook if the centre opens',
      'White often castles long and plays Bh6 to trade it off',
      'Opposite-side castling makes it a race — speed matters',
    ],
    trap:
      'Do not let White play Bc4 + Qd2 + Bh6 and h4-h5 for free — Black needs counterplay immediately.',
  },
  {
    id: 'dragon-yugoslav',
    eco: 'B75',
    name: 'Sicilian: Dragon, Yugoslav Attack',
    side: 'b',
    tags: ['sicilian'],
    moves: [
      'e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6',
      'Be3', 'Bg7', 'f3', 'O-O', 'Qd2', 'Nc6',
    ],
    summary:
      'The sharpest main line of the Dragon: White castles long and storms the kingside while Black attacks on the queenside.',
    white:
      'Play Bh6 to trade the g7-bishop, then h4-h5 and g4. Speed is critical — every tempo counts in the attack.',
    black:
      'Counter with ...Rc8, ...Nxd4, ...b5 and ...Qa5. Meet Bh6 with Bxh6, and use the c-file to invade.',
    ideas: [
      'A pure opposite-side-castling race',
      'White’s h4-h5 plan vs Black’s ...Rc8/...b5 plan',
      'One slow move usually loses — this is a theory-heavy line',
    ],
    trap:
      'The Greek gift sacrifice (Bxh6?) only works when Black’s king cannot escape — check the defensive resources before sacrificing.',
  },
  {
    id: 'sicilian-classical',
    eco: 'B56',
    name: 'Sicilian: Classical Variation',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'Nc6'],
    summary:
      'Black develops the knight to c6 and keeps the position flexible. Sound, classical and less theoretical than the Najdorf.',
    white:
      'The Richter–Rauzer (Bg5, Qd2, 0-0-0, f4) is the main attacking try; otherwise play quietly with Be2 and 0-0.',
    black:
      'Play ...e6, ...Be7, ...0-0 and ...a6/...Bd7, then counter on the c-file. The Scheveningen structure often appears.',
    ideas: [
      'A reliable stepping stone before the sharper systems',
      'White’s Richter–Rauzer is the critical line',
      'Black’s ...Nxd4 and ...e6 plans are common',
    ],
    trap:
      'Watch for the “Boleslavsky hole” on d5 — Black must avoid letting a knight land there permanently.',
  },
  {
    id: 'scheveningen',
    eco: 'B80',
    name: 'Sicilian: Scheveningen Variation',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e6'],
    summary:
      'Black builds the flexible “small centre” with pawns on d6 and e6, aiming to counterattack with ...a6/...b5 and ...e5.',
    white:
      'The Keres Attack (6.g4) is the sharpest weapon; otherwise play Be2/0-0 or Be3/f3 and attack on the kingside.',
    black:
      'Develop with ...Be7, ...0-0, ...a6 and ...Bd7, then choose between ...b5 and ...e5. Patience plus counterplay is the key.',
    ideas: [
      'A very flexible system that can transpose to Najdorf or Taimanov',
      'White’s Keres Attack (g4) is the main theoretical test',
      'Black’s plan: ...b5 and queenside pressure',
    ],
    trap:
      'If Black plays ...e5 too early, the d5-square and the d6-pawn become weak — prepare it properly.',
  },
  {
    id: 'sveshnikov',
    eco: 'B33',
    name: 'Sicilian: Sveshnikov Variation',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e5'],
    summary:
      'Black accepts a backward d6-pawn and a hole on d5 in exchange for massive piece activity and the initiative.',
    white:
      'Exploit the d5-hole with Nd5, keep the king safe and use the strong central outpost. The endgame often favours White.',
    black:
      'Develop actively with ...Bb4, ...0-0 and ...Re8, hit the knights with ...f5, and use the pieces’ energy before the structure hurts.',
    ideas: [
      'Black’s activity compensates for the weak d6-pawn',
      'The d5-outpost is White’s main trump',
      'Very popular at club level because it is forcing and clear',
    ],
    trap:
      'The “Sveshnikov fork” tricks around Nd5 and Nxe7 often catch players who have not studied the main lines.',
  },
  {
    id: 'taimanov',
    eco: 'B47',
    name: 'Sicilian: Taimanov Variation',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5', 'Nf3', 'e6', 'd4', 'cxd4', 'Nxd4', 'Nc6', 'Nc3', 'Qc7'],
    summary:
      'Black develops flexibly with ...e6 and ...Qc7, keeping the structure solid while preparing ...a6/...b5 and ...Bb4.',
    white:
      'Use the space advantage, develop the bishops actively and attack on the kingside. Watch for ...Nxd4 and ...Bb4 trades.',
    black:
      'Play ...a6, ...Nf6, ...Bb4 and ...Bxc3, then use the c-file and ...b5. A healthy structure and clear plans.',
    ideas: [
      'Extremely solid and low-risk for Black',
      'Black often trades the dark-squared bishop with ...Bb4',
      'White’s main try is a slow kingside build-up',
    ],
    trap:
      'If Black allows Ndb5, the knight can jump into d6 — watch the d6-square carefully.',
  },
  {
    id: 'kan',
    eco: 'B41',
    name: 'Sicilian: Kan Variation',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5', 'Nf3', 'e6', 'd4', 'cxd4', 'Nxd4', 'a6'],
    summary:
      'Black delays ...Nf6 and keeps maximum flexibility: ...b5, ...Bb7 and ...Qc7 are all coming.',
    white:
      'Take space with c4 or Be3/Be2, develop and try to punish the slow setup. Watch for ...Bb4+ and ...b5 counterplay.',
    black:
      'Play ...Qc7, ...Nf6, ...Bb7 and ...b5, then pressure the c-file. The setup transposes to many other Sicilians.',
    ideas: [
      'Very flexible move order — hard to prepare against',
      'The ...b5/...Bb7 queenside expansion is the main plan',
      'Black often gets a Hedgehog-style position',
    ],
    trap:
      'Do not let White play e5 and Nd5 unchallenged — the knight on d5 can dominate the position.',
  },
  {
    id: 'accelerated-dragon',
    eco: 'B34',
    name: 'Sicilian: Accelerated Dragon',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'g6'],
    summary:
      'Black fianchettoes quickly without ...d6, aiming for the Dragon setup while keeping the d5-push option open.',
    white:
      'The Maroczy Bind (c4 + Be2 + 0-0) is the main try: squeeze the position and prevent ...d5. Otherwise play the Yugoslav setup.',
    black:
      'Play ...Bg7, ...Nf6 and ...0-0, then strike with ...d5 in one go. If White allows, transpose to a normal Dragon.',
    ideas: [
      'Black avoids the Yugoslav Attack if White plays passively',
      'The Maroczy Bind is White’s main space-grabbing plan',
      'Black’s ...d5 break is the key freeing move',
    ],
    trap:
      'Watch for the “Accelerated Dragon trap”: ...Nxd4 and ...Qa5+ tactics can win a pawn if White is careless.',
  },
  {
    id: 'sicilian-four-knights',
    eco: 'B40',
    name: 'Sicilian: Four Knights Variation',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5', 'Nf3', 'e6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'Nc6'],
    summary:
      'A flexible move order that can turn into a Taimanov, Scheveningen or Sveshnikov depending on both sides’ choices.',
    white:
      'Play Bf4/Be3 and develop, keeping the option of Ndb5 or a kingside attack. Watch for ...Bb4 and ...d5.',
    black:
      'Develop with ...Bb4, ...0-0 and ...d5, or transpose to a Taimanov with ...Qc7/...a6. Keep the structure sound.',
    ideas: [
      'A useful “waiting” system for Black',
      'Can transpose into many Sicilian main lines',
      'Black often gets a comfortable game with ...Bb4',
    ],
    trap:
      'Do not allow the knight to jump to d6 via Ndb5 — the d6-square is a common tactical weakness.',
  },
  {
    id: 'closed-sicilian',
    eco: 'B23',
    name: 'Sicilian: Closed Variation',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5', 'Nc3'],
    summary:
      'White avoids the Open Sicilian and builds a slow kingside attack with Nge2, g3, Bg2 and f4.',
    white:
      'Play g3, Bg2, Nge2, 0-0 and f4, then push on the kingside. Keep the position flexible and avoid early trades.',
    black:
      'Develop with ...Nc6, ...g6, ...Bg7 and ...d6, then counter with ...b5 or ...Rb8. Do not sit passively.',
    ideas: [
      'Less theory than the Open Sicilian',
      'White’s plan: slow build-up with f4-f5',
      'Black’s plan: queenside expansion and ...d5 at the right time',
    ],
    trap:
      'If Black castles short too early, White’s f4-f5 attack can become very dangerous.',
  },
  {
    id: 'alapin',
    eco: 'B22',
    name: 'Sicilian: Alapin Variation',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5', 'c3'],
    summary:
      'White supports d4 and avoids the Open Sicilian theory. Solid, positional and popular at club level.',
    white:
      'Play d4, recapture with the c-pawn or knight, develop and use the central space. Watch for ...d5 and ...Nf6 pressure.',
    black:
      'Play ...Nf6 and ...d5, hitting the e4-pawn and equalising. ...e6 or ...g6 setups both work; avoid passive play.',
    ideas: [
      'White aims for a strong d4/e4 centre',
      'Black’s ...Nf6/...d5 plan is the main equaliser',
      'Good choice if you dislike deep Open Sicilian theory',
    ],
    trap:
      'If White plays e5 too early, Black’s ...Nd5 and ...d6 break the centre down.',
  },
  {
    id: 'smith-morra',
    eco: 'B21',
    name: 'Sicilian: Smith-Morra Gambit',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5', 'd4', 'cxd4', 'c3'],
    summary:
      'White gives up a pawn for fast development and open lines against the black king — the classic anti-Sicilian gambit.',
    white:
      'Recapture on d4, develop Bc4, Bb2 and Nf3, castle and attack the kingside. Speed and open lines are everything.',
    black:
      'Accept the pawn or give it back at the right moment. Develop carefully, castle, and trade pieces to reach a good endgame.',
    ideas: [
      'White gets two active bishops and quick development',
      'Black should often return the pawn to finish development',
      'If Black survives the attack, the extra pawn decides',
    ],
    trap:
      'Accepting everything with ...cxb2? lets Bxb2 and the attack on a1/h8 becomes very strong.',
  },
  {
    id: 'rossolimo',
    eco: 'B31',
    name: 'Sicilian: Rossolimo Variation',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5', 'Nf3', 'Nc6', 'Bb5'],
    summary:
      'White avoids the Open Sicilian by pinning the knight. A favourite of positional players like Carlsen.',
    white:
      'Trade on c6 at the right moment, then play d4/c3 and use the better structure. Keep the bishop active or exchange it to damage Black’s pawns.',
    black:
      'Play ...g6 and ...Bg7 (or ...e6), develop and hit the centre with ...Nf6/...d5. Do not let White get a free e5/d4 bind.',
    ideas: [
      'White avoids heavy theory and plays for a small edge',
      'Black often fianchettoes with ...g6',
      'The bishop trade on c6 can give Black doubled pawns',
    ],
    trap:
      'The “Rossolimo trick” Bxc6 followed by Nxe5 can win a pawn if Black recaptures carelessly.',
  },
  {
    id: 'moscow',
    eco: 'B51',
    name: 'Sicilian: Moscow Variation',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5', 'Nf3', 'd6', 'Bb5+'],
    summary:
      'White checks on b5 to disrupt Black’s development and avoid the main Open Sicilian lines.',
    white:
      'Choose between Bxd7+ (giving Black the bishop pair) and retreating. Develop smoothly and play for a small, safe edge.',
    black:
      'Block with ...Bd7 or ...Nc6/...Nd7 (Budapest-style), develop and aim for active piece play. Do not allow a bind on d5.',
    ideas: [
      'A safe, low-theory anti-Sicilian',
      'Black can get the bishop pair with ...Bd7/Bxd7',
      'White often plays d4 and c4 for a Maroczy-style bind',
    ],
    trap:
      'If Black blocks with ...Nd7 and later misplaces the pieces, White’s d4/Ne5 pressure can be unpleasant.',
  },
  {
    id: 'grand-prix',
    eco: 'B23',
    name: 'Sicilian: Grand Prix Attack',
    side: 'b',
    tags: ['sicilian'],
    moves: ['e4', 'c5', 'Nc3', 'Nc6', 'f4'],
    summary:
      'White launches a quick kingside pawn storm with f4 and Nf3/Bc4, aiming for a fast attack before Black develops.',
    white:
      'Play Nf3, Bc4, 0-0 and f5, then attack on the kingside. Keep the king safe and time the f5 break well.',
    black:
      'Counter in the centre and queenside with ...d5, ...Nf6 and ...Bg4. Do not allow White’s attack for free.',
    ideas: [
      'A practical, club-level weapon against the Sicilian',
      'White’s plan: f4-f5 and Qe1/Be2 attacking setups',
      'Black’s plan: ...d5 and piece pressure on the centre',
    ],
    trap:
      'If Black plays too slowly, f5-f6 and Bxf7 ideas can blow up the kingside.',
  },

  /* ---------------------------------------------------------------- */
  /* Deep main lines — the coach recognises these when they appear     */
  /* ---------------------------------------------------------------- */

  {
    id: 'sicilian-najdorf-english',
    eco: 'B90',
    name: 'Sicilian: Najdorf, English Attack',
    side: 'b',
    tags: ['sicilian'],
    moves: [
      'e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6',
      'Be3', 'e5', 'Nb3', 'Be6', 'f3', 'Be7', 'Qd2', 'O-O', 'O-O-O',
    ],
    summary:
      'The modern main line of the Najdorf: White sets up Be3/f3/Qd2 and castles long, while Black expands on the queenside.',
    white:
      'Play g4 and h4 on the kingside, keep the king safe and use the open h-file. If Black counterattacks, trading pieces usually helps White.',
    black:
      'Counter with ...b5, ...Nbd7 and ...Rc8, and look for ...b4 to drive the c3-knight away. Trading dark-squared bishops eases the defence.',
    ideas: [
      'White’s standard English Attack setup: Be3, f3, Qd2, 0-0-0',
      'Black’s play is on the queenside with ...b5 and ...Rc8',
      'Whoever moves first on their side of the board usually wins',
    ],
    trap:
      'Do not allow Nd5 after a careless ...Nbd7/...Bf8 — the knight on d5 can be a monster.',
  },
  {
    id: 'sicilian-sveshnikov-main',
    eco: 'B33',
    name: 'Sicilian: Sveshnikov, Main Line',
    side: 'b',
    tags: ['sicilian'],
    moves: [
      'e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e5',
      'Ndb5', 'd6', 'Bg5', 'a6', 'Na3', 'b5',
    ],
    summary:
      'The critical Sveshnikov tabiya: Black accepts the d5-hole but gets rapid development and the bishop pair in return.',
    white:
      'Plant a knight on d5, trade the dark-squared bishops if possible, and aim for a favourable endgame. The d5-outpost is the main trump.',
    black:
      'Develop with ...Be6, ...Be7 and ...0-0, then hit the centre with ...f5. The activity must be used before White consolidates.',
    ideas: [
      'Black’s dynamic compensation is worth the weak d6-pawn',
      'White’s N d5 vs Black’s ...f5 break is the strategic fight',
      'A favourite at club level because the plans are clear',
    ],
    trap:
      'Watch for Nd5 followed by Nxe7 or Bxf6 — the tactics around the d5-knight decide many games.',
  },
  {
    id: 'sicilian-taimanov-main',
    eco: 'B47',
    name: 'Sicilian: Taimanov, Main Line',
    side: 'b',
    tags: ['sicilian'],
    moves: [
      'e4', 'c5', 'Nf3', 'e6', 'd4', 'cxd4', 'Nxd4', 'Nc6', 'Nc3', 'Qc7',
      'Be3', 'a6', 'Be2', 'Nf6', 'O-O', 'Bb4',
    ],
    summary:
      'A healthy, flexible Taimanov setup: Black develops, prepares ...b5 and offers to trade the dark-squared bishop.',
    white:
      'Use the extra space, develop the rooks to c1/d1 and attack on the kingside. Keep an eye on the b4-bishop and the c3-knight.',
    black:
      'Play ...0-0, ...Bxc3 and ...b5, then pressure the c-file. The structure is sound, so patience and piece activity are the priorities.',
    ideas: [
      'One of the most reliable Sicilian systems for Black',
      'The ...Bb4/...Bxc3 trade reduces White’s attacking potential',
      'Black’s queenside expansion is the long-term plan',
    ],
    trap:
      'If Black allows Ndb5, the knight can jump to d6 — always watch that square.',
  },
  {
    id: 'sicilian-classical-rauzer',
    eco: 'B60',
    name: 'Sicilian: Classical, Richter-Rauzer',
    side: 'b',
    tags: ['sicilian'],
    moves: [
      'e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'Nc6',
      'Bg5', 'e6', 'Qd2', 'Be7', 'O-O-O', 'O-O',
    ],
    summary:
      'White’s sharpest try against the Classical Sicilian: Bg5, Qd2 and long castling, aiming for a direct attack.',
    white:
      'Play f4 and e5 or h4/g4 depending on Black’s setup. The dark-squared bishop is a key attacker, so avoid trading it without a reason.',
    black:
      'Play ...a6, ...Bd7 and ...Rc8, and meet f4 with ...Nxd4 and ...b5. Counterattack on the c-file before White’s attack lands.',
    ideas: [
      'A direct opposite-side castling battle',
      'Black’s ...Nxd4 and ...b5 plan is the main counterplay',
      'The d5-square and the c-file are the key strategic points',
    ],
    trap:
      'Do not drift with slow moves: White’s f4-f5 and Bh6 ideas can arrive very quickly.',
  },
  {
    id: 'sicilian-kan-main',
    eco: 'B42',
    name: 'Sicilian: Kan, Main Line',
    side: 'b',
    tags: ['sicilian'],
    moves: [
      'e4', 'c5', 'Nf3', 'e6', 'd4', 'cxd4', 'Nxd4', 'a6', 'Bd3', 'Nf6',
      'O-O', 'd6', 'c4', 'g6',
    ],
    summary:
      'A flexible Kan structure that can turn into a Hedgehog: Black keeps a healthy pawn chain and waits for the right moment to strike.',
    white:
      'Take space with c4, develop the pieces and try to prevent ...b5. A knight on d5 or a kingside attack are the main plans.',
    black:
      'Play ...Bg7, ...0-0 and ...Nbd7, then choose between ...b5 and ...e5. The Hedgehog setup is solid and full of counterplay.',
    ideas: [
      'The Kan is one of the most flexible Sicilian move orders',
      'Black often gets a Hedgehog with ...b6/...Bb7',
      'White’s space can become a target if it is overextended',
    ],
    trap:
      'If Black plays ...e5 too early, the d5-square and the d6-pawn become very weak.',
  },
  {
    id: 'sicilian-scheveningen-keres',
    eco: 'B81',
    name: 'Sicilian: Scheveningen, Keres Attack',
    side: 'b',
    tags: ['sicilian'],
    moves: [
      'e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e6',
      'g4', 'h6', 'h4',
    ],
    summary:
      'The Keres Attack is White’s most direct weapon against the Scheveningen: a quick g4-g5 pawn storm on the kingside.',
    white:
      'Push g4-g5 and h4-h5, open lines against the black king and keep the queen flexible. Speed matters more than material here.',
    black:
      'Meet the storm with ...h6, ...Nc6 and ...d5, or counter in the centre. If White’s attack stalls, the extra central play decides.',
    ideas: [
      'The Keres Attack is the main theoretical test of the Scheveningen',
      'Black must hit back with ...d5 or ...e5',
      'A single slow move can allow a crushing g5-g6 advance',
    ],
    trap:
      'Do not allow g5-g6 for free — the pawn on g6 can rip the kingside apart.',
  },
  {
    id: 'sicilian-alapin-main',
    eco: 'B22',
    name: 'Sicilian: Alapin, Main Line',
    side: 'b',
    tags: ['sicilian'],
    moves: [
      'e4', 'c5', 'c3', 'Nf6', 'e5', 'Nd5', 'd4', 'cxd4', 'Nf3', 'Nc6',
      'cxd4', 'd6',
    ],
    summary:
      'The main Alapin tabiya: White builds a broad centre, Black attacks it with ...Nd5 and ...d6.',
    white:
      'Support the centre with Nf3 and Be2, develop quickly and use the space. Avoid pushing too many pawns without piece support.',
    black:
      'Hit the centre with ...d6 and ...dxe5, develop the pieces and target the d4-pawn. A solid structure and active pieces equalise.',
    ideas: [
      'White’s plan is a big d4/e5 centre',
      'Black’s ...Nd5 and ...d6 break is the standard equaliser',
      'A good choice for players who want to avoid Open Sicilian theory',
    ],
    trap:
      'If Black grabs material carelessly, White’s e5-pawn and quick development can create a dangerous initiative.',
  },
  {
    id: 'sicilian-rossolimo-main',
    eco: 'B31',
    name: 'Sicilian: Rossolimo, Main Line',
    side: 'b',
    tags: ['sicilian'],
    moves: [
      'e4', 'c5', 'Nf3', 'Nc6', 'Bb5', 'g6', 'O-O', 'Bg7', 'Re1', 'Nf6',
    ],
    summary:
      'A positional Rossolimo where Black fianchettoes and White keeps the tension, aiming for a small but lasting edge.',
    white:
      'Play d4 and Nc3, keep the bishop or trade it at the right moment, and use the space. The c6-knight is the target of the pressure.',
    black:
      'Develop with ...Bg7, ...0-0 and ...d5, and challenge the centre. Trading the b5-bishop with ...Bd7/...a6 is often welcome.',
    ideas: [
      'White avoids Open Sicilian theory and plays for a small edge',
      'Black’s ...d5 break is the main freeing move',
      'The bishop on b5 can become a target after ...a6',
    ],
    trap:
      'Watch for Bxc6 followed by Nxe5 — the pawn grab can be poisoned if Black recaptures carelessly.',
  },
  {
    id: 'sicilian-accelerated-maroczy',
    eco: 'B36',
    name: 'Sicilian: Accelerated Dragon, Maroczy Bind',
    side: 'b',
    tags: ['sicilian'],
    moves: [
      'e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'g6', 'c4', 'Bg7',
      'Be2', 'Nf6', 'Nc3', 'O-O',
    ],
    summary:
      'The Maroczy Bind: White clamps down on d5 and builds a space advantage, while Black prepares the freeing ...d5 break.',
    white:
      'Squeeze with c4/e4, develop the pieces and prevent ...d5. A slow build-up on the queenside and kingside is the classic plan.',
    black:
      'Play ...d5 at the right moment, develop the pieces and use the c-file. If White stops ...d5, counter with ...b5 or ...a5.',
    ideas: [
      'White’s space advantage is real but hard to convert',
      'Black’s whole plan revolves around the ...d5 break',
      'A good practical choice against the Accelerated Dragon',
    ],
    trap:
      'Do not play ...d5 too early if the tactics do not work — the d5-pawn can become a permanent weakness.',
  },
  {
    id: 'italian-pianissimo',
    eco: 'C50',
    name: 'Italian: Giuoco Pianissimo',
    side: 'w',
    tags: ['e4'],
    moves: [
      'e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6',
      'O-O', 'O-O',
    ],
    summary:
      'The quiet main line of the Italian: both sides develop slowly, and the game becomes a manoeuvring battle around the centre.',
    white:
      'Play Re1, Nbd2 and d4 at the right moment, or build a kingside attack with Ng5 and Qf3. Do not rush the central break.',
    black:
      'Mirror the setup with ...a6, ...Ba7 and ...Re8, and meet d4 with ...exd4 or ...c6. Patience and piece activity matter.',
    ideas: [
      'A rich positional Italian, popular at every level',
      'White’s slow d4 break is the main plan',
      'Both sides often manoeuvre for a long time before the first trade',
    ],
    trap:
      'The old Ng5 trick can be dangerous if Black is careless — always check the f7 tactics.',
  },
  {
    id: 'ruy-morphy',
    eco: 'C60',
    name: 'Ruy Lopez: Morphy Defense',
    side: 'w',
    tags: ['e4'],
    moves: [
      'e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7',
      'Re1', 'b5', 'Bb3', 'd6',
    ],
    summary:
      'The classical Ruy Lopez main line: Black plays ...a6/...b5, White keeps the bishop and both sides fight for the centre.',
    white:
      'Play c3 and d4, or a slow d3/Nbd2 setup. The Re1/c3/d4 plan puts pressure on e5 and the centre.',
    black:
      'Complete development with ...0-0 and ...Na5/...c5, and challenge the b3-bishop. Freeing the position with ...d5 is the goal.',
    ideas: [
      'The most classical Ruy Lopez structure',
      'White pressures e5 indirectly through the c6-knight',
      'Black’s ...Na5 and ...c5 are the standard counterplay',
    ],
    trap:
      'Do not let the b3-bishop get trapped after ...c5/...c4 — the Noah’s Ark trap is real.',
  },
  {
    id: 'scotch-mieses',
    eco: 'C45',
    name: 'Scotch: Mieses Variation',
    side: 'w',
    tags: ['e4'],
    moves: [
      'e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Nf6', 'Nxc6', 'bxc6',
      'e5', 'Qe7', 'Qe2', 'Nd5',
    ],
    summary:
      'A sharp Scotch main line: White trades on c6 and pushes e5, while Black develops actively and targets the pawns.',
    white:
      'Support the e5-pawn, develop the bishops and castle, and use the better pawn structure. The endgame often favours White.',
    black:
      'Develop with ...Qe7, ...Nd5 and ...Bb7, and attack the e5-pawn. Active piece play compensates for the damaged queenside pawns.',
    ideas: [
      'White gets a strong e5-pawn and the better structure',
      'Black’s pieces are active, so White must not drift',
      'A favourite line for players who like open, forcing positions',
    ],
    trap:
      'The e5-pawn can become a target if White forgets to support it — watch for ...d6 at the right moment.',
  },
  {
    id: 'vienna-gambit',
    eco: 'C29',
    name: 'Vienna Gambit',
    side: 'w',
    tags: ['e4'],
    moves: ['e4', 'e5', 'Nc3', 'Nf6', 'f4', 'd5', 'fxe5', 'Nxe4'],
    summary:
      'A sharp Vienna offshoot: White offers the f-pawn for a big centre and attacking chances against the black king.',
    white:
      'Play Nf3, Be2 or Bc4, castle and attack on the kingside. The open f-file and the e5-pawn are the key assets.',
    black:
      'Hold the e4-knight, develop with ...Be7/...0-0 and challenge the centre. Returning material at the right moment is often best.',
    ideas: [
      'White gets a strong centre and open lines',
      'Black’s extra pawn matters less than finishing development',
      'A dangerous practical weapon at club level',
    ],
    trap:
      'Grabbing more pawns with ...Nxe4/...Nxc3 can leave Black’s king exposed to a fast attack.',
  },
  {
    id: 'french-winawer',
    eco: 'C18',
    name: 'French: Winawer Variation',
    side: 'b',
    tags: ['e4'],
    moves: [
      'e4', 'e6', 'd4', 'd5', 'Nc3', 'Bb4', 'e5', 'c5', 'a3', 'Bxc3+',
      'bxc3',
    ],
    summary:
      'The sharpest French: Black gives up the dark-squared bishop to damage White’s structure and attack the centre.',
    white:
      'Use the bishop pair and the big centre, but be careful with the doubled c-pawns. Attack on the kingside before Black untangles.',
    black:
      'Play ...Qc7, ...Ne7 and ...cxd4, and target the doubled pawns. The position is strategically unbalanced but rich in chances.',
    ideas: [
      'Black trades the bishop to wreck White’s pawns',
      'White’s bishop pair is a long-term trump',
      'The “poisoned pawn” line is one of the sharpest in chess',
    ],
    trap:
      'Do not grab the c3-pawn too early — the queen can get trapped and White’s attack arrives first.',
  },
  {
    id: 'caro-advance',
    eco: 'B12',
    name: 'Caro-Kann: Advance Variation',
    side: 'w',
    tags: ['e4'],
    moves: ['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5', 'Nf3', 'e6', 'Be2', 'c5'],
    summary:
      'White grabs space with e5 and Black hits back with ...c5 — a strategic battle between space and the pawn break.',
    white:
      'Support the centre, develop the pieces and keep the king safe. The plan is a slow kingside build-up with Be3 and Qd2.',
    black:
      'Play ...c5 and ...Nc6, pressure the d4-pawn and develop the bishop actively. The ...c4 break is often the key.',
    ideas: [
      'White’s space advantage vs Black’s ...c5 counterplay',
      'The c8-bishop is already active on f5 — a Caro-Kann success',
      'Black often gets a comfortable game if White overextends',
    ],
    trap:
      'Do not let Black play ...c4 and ...Nc6 for free — the d4-pawn can collapse.',
  },
  {
    id: 'pirc-austrian',
    eco: 'B09',
    name: 'Pirc: Austrian Attack',
    side: 'w',
    tags: ['e4'],
    moves: [
      'e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6', 'f4', 'Bg7', 'Nf3', 'O-O',
      'Bd3',
    ],
    summary:
      'White’s most aggressive setup against the Pirc: a big pawn centre with f4 and a direct kingside attack.',
    white:
      'Play e5, Bd3 and Qe1/h4, then attack the black king. The space advantage is huge, so avoid unnecessary trades.',
    black:
      'Hit the centre with ...c5 and ...Nc6, and use the g7-bishop. Counterplay must arrive before White’s attack matures.',
    ideas: [
      'The Austrian Attack is the main theoretical test of the Pirc',
      'White’s f4-pawn supports a fast e5 push',
      'Black’s ...c5 break is the standard antidote',
    ],
    trap:
      'If Black is too passive, e5 and Bd3 can lead to a quick mating attack.',
  },
  {
    id: 'two-knights',
    eco: 'C55',
    name: 'Two Knights Defense',
    side: 'w',
    tags: ['e4'],
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'],
    summary:
      'Black develops the knight and invites the sharp 4.Ng5 lines — a direct, tactical answer to the Italian.',
    white:
      'Choose between the aggressive Ng5 (Fried Liver territory) and the solid d3/0-0 setup. Calculate carefully in the Ng5 lines.',
    black:
      'Play ...Nxe4 or the main ...d5, and be ready for the Fried Liver Attack. Active piece play is the compensation.',
    ideas: [
      'The Two Knights leads to sharp, forcing play',
      '4.Ng5 is the critical test of Black’s setup',
      'Black must know the tactics or choose a quieter line',
    ],
    trap:
      'The Fried Liver Attack (Ng5 and Nxf7) can win material if Black is careless — know the defence.',
  },
  {
    id: 'petrov',
    eco: 'C42',
    name: 'Petrov Defense',
    side: 'w',
    tags: ['e4'],
    moves: ['e4', 'e5', 'Nf3', 'Nf6'],
    summary:
      'Black counters symmetrically and attacks the e4-pawn — solid, drawing-ish and very popular at the top level.',
    white:
      'Play Nxe5 or d4, develop actively and try to create a small initiative. Avoid drifting into a passive symmetrical endgame.',
    black:
      'Recapture on e4, develop the pieces and aim for a comfortable, solid position. The Petrov is hard to beat but rarely wins by force.',
    ideas: [
      'A reliable drawing weapon for Black',
      'White must play actively to avoid a sterile position',
      'The main lines lead to balanced, technical struggles',
    ],
    trap:
      'The Cochrane Gambit (Nxf7) is a real practical weapon — Black must know the theory.',
  },
  {
    id: 'philidor',
    eco: 'C41',
    name: 'Philidor Defense',
    side: 'w',
    tags: ['e4'],
    moves: ['e4', 'e5', 'Nf3', 'd6'],
    summary:
      'Black defends e5 with ...d6, accepting a passive but resilient position. Solid and easy to learn.',
    white:
      'Take space with d4, develop the pieces and attack the passive setup. The centre and the f-file are the main sources of play.',
    black:
      'Play ...Nf6, ...Be7 and ...0-0, then free the position with ...exd4 or ...c5. Do not stay passive forever.',
    ideas: [
      'A solid but slightly passive defence',
      'White’s d4 push is the main space-gaining plan',
      'Black must find a pawn break to avoid being squeezed',
    ],
    trap:
      'The Légal trap (Nxe5 and Bxf7+) can win the queen if Black is careless — always check the pins.',
  },
  {
    id: 'giuoco-piano',
    eco: 'C50',
    name: 'Giuoco Piano',
    side: 'w',
    tags: ['e4'],
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'],
    summary:
      'The “quiet game”: both bishops develop to active diagonals and the battle revolves around the centre and f7.',
    white:
      'Play c3 and d4, castle and build a slow attack. The Italian setup is flexible and hard to refute.',
    black:
      'Mirror with ...Nf6, ...d6 and ...0-0, then challenge the centre. The ...Na5/...c5 plan is often useful.',
    ideas: [
      'A classical, easy-to-learn opening for both sides',
      'White’s c3/d4 break is the main plan',
      'The f7-square is the tactical weak point',
    ],
    trap:
      'Do not allow Ng5 and Bxf7+ tricks — the f7 tactics are always in the air.',
  },
  {
    id: 'danish-accepted',
    eco: 'C21',
    name: 'Danish Gambit: Accepted',
    side: 'w',
    tags: ['e4'],
    moves: [
      'e4', 'e5', 'd4', 'exd4', 'c3', 'dxc3', 'Bc4', 'cxb2', 'Bxb2',
    ],
    summary:
      'White sacrifices two pawns for a huge lead in development and two raking bishops — pure attacking chess.',
    white:
      'Develop every piece, castle, and attack f7 and the black king. The bishops on c4/b2 are worth more than the pawns.',
    black:
      'Return material at the right moment, complete development and trade pieces. The extra pawns win if the attack fizzles.',
    ideas: [
      'White gets rapid development and two strong bishops',
      'Black should often give back a pawn to finish development',
      'A great practical weapon in fast games',
    ],
    trap:
      'If Black holds everything, White’s attack can run out of steam — calculate before sacrificing more.',
  },
  {
    id: 'kings-gambit-accepted',
    eco: 'C33',
    name: 'King’s Gambit: Accepted',
    side: 'w',
    tags: ['e4'],
    moves: ['e4', 'e5', 'f4', 'exf4', 'Nf3', 'g5', 'h4', 'g4', 'Ne5'],
    summary:
      'The classical King’s Gambit: Black holds the extra pawn with ...g5, White attacks the weakened kingside.',
    white:
      'Play Bc4, d4 and 0-0, and use the open f-file. The attack is worth more than the pawn if the pieces coordinate.',
    black:
      'Defend accurately with ...Nf6, ...d6 and ...Bg7, and give back material to finish development. A safe king is the priority.',
    ideas: [
      'White gets the f-file and a lead in development',
      'Black’s ...g5 weakens the kingside',
      'A sharp, romantic opening with plenty of traps',
    ],
    trap:
      'Do not grab more pawns with ...gxh4 — opening the h-file can be fatal against an accurate attack.',
  },
  {
    id: 'london-main',
    eco: 'D02',
    name: 'London System: Main Setup',
    side: 'w',
    tags: ['d4'],
    moves: [
      'd4', 'd5', 'Nf3', 'Nf6', 'Bf4', 'e6', 'e3', 'c5', 'c3', 'Nc6',
      'Nbd2', 'Bd6',
    ],
    summary:
      'The complete London setup: Bf4, e3, c3, Nbd2 and 0-0 — solid, easy to play and hard to break down.',
    white:
      'Complete development, then attack with Ne5 and Qf3 or expand on the queenside. The position is low-risk with clear plans.',
    black:
      'Challenge the bishop with ...Bd6/...Nh5, hit the centre with ...c5 and ...Qb6, and avoid passivity.',
    ideas: [
      'A reliable system with very little theory',
      'The Bf4 bishop is active but can be traded or attacked',
      'White often plays Ne5 and f4 for a kingside attack',
    ],
    trap:
      'The London trap Bxb8? Qa5+ can win a bishop — always check queen checks before grabbing material.',
  },
  {
    id: 'dutch',
    eco: 'A80',
    name: 'Dutch Defense',
    side: 'b',
    tags: ['d4'],
    moves: ['d4', 'f5'],
    summary:
      'Black avoids symmetry and fights for the kingside dark squares with ...f5 — aggressive, unbalanced and full of traps.',
    white:
      'Take space with e4 or g3/Bg2, and exploit the weakened e6/e8 diagonal. The king’s position after ...f5 can become loose.',
    black:
      'Play ...Nf6, ...e6 and ...Be7 or the Leningrad ...g6/...Bg7 setup, then attack on the kingside. The ...e5 break is the main goal.',
    ideas: [
      'A sharp alternative to the usual 1.d4 defences',
      'Black gets active piece play on the kingside',
      'The ...e5 break is Black’s main strategic goal',
    ],
    trap:
      'Do not allow e4-e5 followed by Ng5 — the dark squares around the black king can become very weak.',
  },
  {
    id: 'benoni',
    eco: 'A60',
    name: 'Benoni Defense',
    side: 'b',
    tags: ['d4'],
    moves: ['d4', 'Nf6', 'c4', 'c5', 'd5', 'e6'],
    summary:
      'Black accepts a cramped position and a backward d6-pawn in exchange for the half-open e-file and queenside pressure.',
    white:
      'Use the d5-space advantage, develop the pieces and attack the d6-pawn. The endgame usually favours White.',
    black:
      'Play ...exd5, ...Re8 and ...Bg7, and attack on the queenside with ...b5. Piece activity is the compensation.',
    ideas: [
      'A dynamic imbalance: space vs active pieces',
      'Black’s ...b5 and ...Re8 are the main plans',
      'White’s d5-pawn can become a target if it is overprotected',
    ],
    trap:
      'If Black plays too passively, White’s d5-pawn and queenside space can squeeze the life out of the position.',
  },
  {
    id: 'benko',
    eco: 'A57',
    name: 'Benko Gambit',
    side: 'b',
    tags: ['d4'],
    moves: ['d4', 'Nf6', 'c4', 'c5', 'd5', 'b5'],
    summary:
      'Black sacrifices the b-pawn for long-term queenside pressure on the a- and b-files — one of the soundest gambits.',
    white:
      'Accept the pawn, develop carefully and return material at the right moment. The extra pawn matters if White can consolidate.',
    black:
      'Play ...axb5, ...Bb7 and ...Ba6, and pile up on the a/b-files. The pressure is worth more than the pawn in many lines.',
    ideas: [
      'Black gets lasting queenside pressure for a pawn',
      'White often returns the pawn to finish development',
      'A practical favourite at club and master level',
    ],
    trap:
      'If Black’s pressure fizzles, the extra pawn wins the endgame — Black must keep the initiative.',
  },
  {
    id: 'catalan',
    eco: 'E00',
    name: 'Catalan Opening',
    side: 'w',
    tags: ['d4'],
    moves: ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2'],
    summary:
      'White combines the Queen’s Gambit with a kingside fianchetto, putting long-term pressure on the long diagonal.',
    white:
      'Play Nf3, 0-0 and Qc2 or Qa4, and squeeze on the queenside. The g2-bishop is the long-term attacking piece.',
    black:
      'Free the position with ...dxc4 and ...b5, or play a solid ...Be7/...0-0 setup. The c4-pawn can be a target.',
    ideas: [
      'A positional, long-term opening for White',
      'The g2-bishop pressures the queenside and the centre',
      'Black must solve the c8-bishop and the ...dxc4 timing',
    ],
    trap:
      'If Black holds the c4-pawn too long, the queen and bishop can get tied down defending it.',
  },
  {
    id: 'queens-indian',
    eco: 'E12',
    name: 'Queen’s Indian Defense',
    side: 'b',
    tags: ['d4'],
    moves: ['d4', 'Nf6', 'c4', 'e6', 'Nf3', 'b6'],
    summary:
      'Black fianchettoes the queenside bishop and fights for e4 — a solid, respected defence to the Queen’s Gambit.',
    white:
      'Play g3/Bg2 or e3/Be2, develop and use the central space. The battle often revolves around the e4-square.',
    black:
      'Play ...Bb7, ...Be7 and ...0-0, and challenge e4 with ...Ne4 or ...d5. A healthy structure and active pieces are the goals.',
    ideas: [
      'Black controls e4 from the long diagonal',
      'White often gets a small space advantage',
      'A reliable, low-risk defence at the top level',
    ],
    trap:
      'Do not allow a knight to land on c6/d6 for free — Black’s queenside can become cramped.',
  },

  /* ---------------------------------------------------------------- */
  /* 1.d4 — broader coverage                                          */
  /* ---------------------------------------------------------------- */
  {
    id: 'london',
    eco: 'D02',
    name: 'London System',
    side: 'w',
    tags: ['d4'],
    moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'],
    summary:
      'White develops the dark-squared bishop outside the pawn chain and builds a solid, easy-to-play setup: e3, c3, Bd3, Nbd2, 0-0.',
    white:
      'Play e3, c3, Bd3, Nbd2 and castle, then attack on the kingside with Ne5 and Qf3. Very little theory and hard to break.',
    black:
      'Challenge the bishop with ...Bf5 or ...Nh5, hit the centre with ...c5 and ...Qb6, and avoid a passive setup.',
    ideas: [
      'A reliable system for players who dislike heavy theory',
      'The Bf4 bishop is active but can be attacked with ...Nh5/...Bf5',
      'White often plays Ne5 and f4 for a kingside attack',
    ],
    trap:
      'The “London trap” Bxb8? Qa5+ can win the bishop — always check queen checks before grabbing material.',
  },
  {
    id: 'qgd',
    eco: 'D30',
    name: 'Queen’s Gambit Declined',
    side: 'w',
    tags: ['d4'],
    moves: ['d4', 'd5', 'c4', 'e6'],
    summary:
      'The classical answer to the Queen’s Gambit: Black keeps the centre solid with ...e6 and develops behind it.',
    white:
      'Develop Nc3, Nf3, Bg5 and e3, then use the queenside space. The minority attack with b4-b5 is the classic plan.',
    black:
      'Play ...Nf6, ...Be7, ...0-0 and ...Nbd7, then free the position with ...dxc4 or ...c5. Solve the c8-bishop problem.',
    ideas: [
      'One of the most reliable defences to 1.d4',
      'White’s minority attack (b4-b5) is a key plan',
      'Black’s c8-bishop is the long-term problem piece',
    ],
    trap:
      'Do not grab the c4-pawn too greedily — the queen can get stranded and White gets a big centre.',
  },
  {
    id: 'kid',
    eco: 'E60',
    name: 'King’s Indian Defense',
    side: 'b',
    tags: ['d4'],
    moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7'],
    summary:
      'Black allows White a big centre, then attacks it with ...e5/...c5 and a kingside attack. Extremely dynamic.',
    white:
      'Build the big centre with d4/c4/e4, then attack on the queenside or play the sharp Sämisch (f3, Be3, Qd2, 0-0-0).',
    black:
      'Play ...d6, ...0-0, ...e5 (or ...c5) and attack on the kingside with ...f5/...g5. The g7-bishop and the f-pawn lead the attack.',
    ideas: [
      'A hypermodern battle of opposite plans',
      'Black attacks on the kingside, White on the queenside',
      'The Sämisch and Classical lines are the main battlegrounds',
    ],
    trap:
      'If Black plays ...e5 too soon without preparing, White’s d5 push can shut the g7-bishop out of the game.',
  },
  {
    id: 'nimzo',
    eco: 'E20',
    name: 'Nimzo-Indian Defense',
    side: 'b',
    tags: ['d4'],
    moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'],
    summary:
      'Black pins the c3-knight and fights for the dark squares. One of the most respected defences to 1.d4.',
    white:
      'Choose between doubling pawns with a3/Bxc3 (bishop pair) or the Rubinstein 4.e3 with a big centre. Play for space and the two bishops.',
    black:
      'Trade on c3 at the right moment, target the doubled pawns and control e4. The ...b6/...Bb7 setup is common.',
    ideas: [
      'Black fights for control of e4 and the dark squares',
      'White often gets the bishop pair after a3/Bxc3',
      'A favourite of top-level players for its strategic depth',
    ],
    trap:
      'Grabbing the c4-pawn with ...Bxc3+/...Qxc4 can leave Black’s queen exposed to a big centre.',
  },
  {
    id: 'grunfeld',
    eco: 'D80',
    name: 'Grünfeld Defense',
    side: 'b',
    tags: ['d4'],
    moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5'],
    summary:
      'Black strikes at the centre immediately and lets White build a huge pawn centre — then attacks it with pieces and the g7-bishop.',
    white:
      'Build the big centre, develop and use the space. The Exchange Variation (Nxd5) and the Russian System are the main tries.',
    black:
      'Pressure the centre with ...Bg7, ...c5 and ...Nc6, and use the long diagonal. Do not let White’s pawns roll unchallenged.',
    ideas: [
      'A hypermodern counterattack on the centre',
      'Black often gets a dangerous initiative if White overextends',
      'Very popular at the top level alongside the King’s Indian',
    ],
    trap:
      'If Black is careless, White’s d5-push and the space advantage can leave the g7-bishop passive.',
  },
  {
    id: 'queens-gambit',
    eco: 'D06',
    name: 'Queen’s Gambit',
    side: 'w',
    tags: ['d4'],
    moves: ['d4', 'd5', 'c4'],
    summary:
      'White offers the c4-pawn to deflect Black’s d5-pawn and dominate the centre. Not a true gambit — the pawn is usually recovered.',
    white:
      'Apply central pressure, develop Nc3/Nf3 and the bishops, and aim for a space advantage. Play e4 at the right moment.',
    black:
      'Accept with ...dxc4 (QGA) and hold the pawn, or decline with ...e6/...c6 (QGD/Slav). Fight for the centre and free the position.',
    ideas: [
      'One of the oldest and most respected 1.d4 systems',
      'The c4-pawn is usually recovered — it is a positional gambit',
      'Transposes into many major openings',
    ],
    trap:
      'If Black grabs c4 and tries to keep it, the queen can get chased around and White gets a big centre.',
  },
  {
    id: 'slav',
    eco: 'D10',
    name: 'Slav Defense',
    side: 'b',
    tags: ['d4'],
    moves: ['d4', 'd5', 'c4', 'c6'],
    summary:
      'Black defends d5 with the c-pawn, keeping the c8-bishop’s diagonal open — a solid, respected answer to the Queen’s Gambit.',
    white:
      'Develop Nc3, Nf3 and Bf4/Bg5, and use the space. The main lines involve a big centre and active piece play.',
    black:
      'Play ...Nf6, ...dxc4 and ...Bf5 to develop the bishop actively. Aim for a solid structure and a comfortable game.',
    ideas: [
      'Keeps the c8-bishop free, unlike the QGD',
      'Black often gets a solid, slightly passive position',
      'The “Slav triangle” (...c6/...e6) is very resilient',
    ],
    trap:
      'The Geller Gambit (5.e4) can give White a dangerous attack if Black is not prepared.',
  },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

const positionKey = fen => fen.split(' ').slice(0, 4).join(' ');
let openingPositions;
const openingCache = new Map();

export function findOpening(sanMoves, startFen = undefined) {
  const cacheKey = `${startFen || ''}|${sanMoves.join(' ')}`;
  if (openingCache.has(cacheKey)) return openingCache.get(cacheKey);
  if (!openingPositions) {
    openingPositions = new Map();
    for (const opening of OPENINGS) {
      const game = new Chess();
      for (const san of opening.moves) game.move(san);
      const key = positionKey(game.fen());
      const previous = openingPositions.get(key);
      if (!previous || previous.moves.length < opening.moves.length) openingPositions.set(key, opening);
    }
  }
  let best = null;
  const game = new Chess(startFen);
  const initial = openingPositions.get(positionKey(game.fen()));
  if (initial) best = initial;
  for (const san of sanMoves) {
    try { game.move(san); } catch { break; }
    const opening = openingPositions.get(positionKey(game.fen()));
    if (opening && (!best || opening.moves.length > best.moves.length)) best = opening;
  }
  if (openingCache.size >= 128) openingCache.delete(openingCache.keys().next().value);
  openingCache.set(cacheKey, best);
  return best;
}

export function searchOpenings(query = '', filter = 'all') {
  const q = query.trim().toLowerCase();

  const scored = [];
  for (const opening of OPENINGS) {
    if (filter !== 'all' && !opening.tags.includes(filter)) continue;
    if (!q) {
      scored.push({ opening, score: 0 });
      continue;
    }

    const name = opening.name.toLowerCase();
    const eco = opening.eco.toLowerCase();
    const body = [
      opening.summary,
      opening.white,
      opening.black,
      ...opening.ideas,
      ...opening.tags,
    ]
      .join(' ')
      .toLowerCase();

    // Name matches are what people mean; body matches are a fallback.
    let score = -1;
    if (name === q) score = 100;
    else if (name.startsWith(q)) score = 80;
    else if (name.includes(q)) score = 60;
    else if (eco.startsWith(q)) score = 40;
    else if (body.includes(q)) score = 20;

    if (score >= 0) scored.push({ opening, score });
  }

  scored.sort((a, b) => b.score - a.score || a.opening.name.localeCompare(b.opening.name));
  return scored.map((entry) => entry.opening);
}

