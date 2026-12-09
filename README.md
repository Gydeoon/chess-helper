# Chess Helper

A local chess board with Stockfish analysis, play-vs-computer, PGN import, and
built-in mate puzzles. No build step, no account, no cloud — everything runs in
your browser, and Stockfish runs locally in a Web Worker.

## Open online

**[Open Chess Helper](https://gydeoon.github.io/chess-helper/)**

The app can be hosted on **GitHub Pages**. Visitors open the published HTTPS
link directly: no installation, account, local server, or API key is needed.
The Stockfish worker and WebAssembly file load from the same site and calculate
on each visitor's device.

To publish this repository, open **Settings → Pages**, choose **Deploy from a
branch**, then select **main** and **/ (root)**. The `.nojekyll` file serves the
application as static files. Keep `index.html`, `assets`, `css`, `js`, and `vendor`
in the repository; the WASM engine must be uploaded as well. Relative asset URLs
support repository sites such as `https://USERNAME.github.io/chess-helper/`.

After Pages is enabled, pushing changes to `main` updates the published site.
This shares access to the app; live multiplayer is not currently implemented.

## Run locally

Double-click **`start.bat`**.

It starts a small local web server and opens <http://localhost:8080>. Keep the
server window open while you use the app.

Manual alternative (from this folder):

```sh
python -m http.server 8080 --bind 127.0.0.1
# then open http://localhost:8080
```

> Opening `index.html` directly as a `file://` URL will not work: browsers block
> ES modules and the Stockfish worker/WASM in that mode. Use the local server.

## Features

- **Interactive board** — click-to-move or pointer drag with a centered lifted
  piece, legal target preview, smooth illegal-drop return, capture fade, last-move
  and check highlights, promotion picker, board flip. On touch screens, tapping
  a piece selects it without blocking page scroll; dragging the selected piece
  uses the same lifted-piece interaction.
- **Stockfish analysis** — depth slider (6–22), four candidate searches, live eval bar,
  principal variations in SAN, best-move arrow, "Play best". Each suggestion
  shows its **win chance** for the side to move plus the percentage gap to the
  best move; the panel keeps its order stable instead of flipping between
  near-equal moves while the search deepens. Candidates are compared only after
  a complete iteration at the same depth. Bounded scores are excluded from exact
  comparisons, and obsolete searches are cancelled as soon as the position changes.
- **Game Review** — review an imported PGN or completed game on demand. Local Stockfish
  grades each move for both players, estimates accuracy, marks book moves and
  Brilliant/Great/Best/Excellent/Good/Inaccuracy/Mistake/Blunder, and adds the
  grade to move history. Filter by category to jump to the move and read the
  engine's reason. Brilliant and Great are intentionally conservative local
  estimates, not Chess.com's proprietary ratings. A review can be cancelled and
  never changes the game position.
- **Coach** — a chess.com-style explanation panel with two mascots
  (**Coach Hikaru** 😎 and **Mittens** 🐱). Start from **Understand this position**
  in Analyze or choose Coach. Lessons explain what to examine first, why the
  suggested move works, and what to do after the opponent's reply. They inspect
  checks, captures, forks (including king forks), pins, skewers, development,
  central control, bishop diagonals, rook files, and pawn structure. A separate
  study board lets you compare a main recommendation with up to three alternatives, step through
  six plies with explanations, and inspect the net material change without
  changing your game. **Pause & think** questions reveal a position-specific
  answer when expanded. Detailed alternative and evaluation notes can be
  folded away. The coach also grades the move you just played (Best / Excellent /
  Good / Book / Inaccuracy / Mistake / Blunder) using cached evaluations.
  Coaching always follows the side at the bottom of the board. Flip the board
  to change your side. On the opponent's turn, it reviews your previous choice
  and the reply to prepare for; opponent moves are not presented as your own
  recommendations. Each alternative includes its evaluation gap, concrete
  differences, and a sample reply. Near-equal choices are identified as such.
- **Opening coach + library** — 66 curated opening lines (deep Sicilian systems
  for Black, 1.e4 systems for White, plus 1.d4 main lines). The coach recognises
  the deepest recognized opening position and shows both sides' plans.
  Equivalent positions reached by a different move order are recognized as well.
  The searchable library modal includes an ECO code, main line, key ideas and a
  trap for every entry, with **Load & study** to set the line up on the board.
- **Play vs computer** — choose White, Black, or random; 8 strength levels
  (Stockfish Skill Level + depth and time budgets). Maximum searches up to depth
  22 with six seconds per move; the actual reached depth depends on the device
  and position. Illegal moves are blocked while it thinks. Search positions include
  the played move history so Stockfish can account for repetitions.
- **PGN import/export** — paste a PGN to load and analyze it move by move;
  export the current game. FEN load/copy is included too.
- **Puzzles** — 12 verified forced mates (mate in 1 and 2) with hints and a
  "show solution" walkthrough. Other legal solutions are accepted when a bounded
  mate solver proves they force mate within the puzzle's remaining move limit
  against every legal defense; their continuation replaces the sample line.
- **Move navigation** — first / previous / next / last, clickable move list,
  arrow-key shortcuts.
- **Consistent interface** — warm dark panels, green actions, shared design
  tokens, visible keyboard focus, and associated inline FEN/PGN errors, following
  the local [design implementation](.md/IMPLEMENTATION.md).
  Vector chess pieces move with a short animation (disabled for reduced-motion
  preferences). The sidebar uses a single reading surface. In Coach, **Idea**
  explains the recommendation, **Compare** covers three alternatives, and
  **Explore** opens the independent continuation board. Engine depth and
  automatic analysis are under **Analysis settings**.
  Sage accents and ivory board squares keep the workspace calm. Player rows
  follow board orientation and indicate whose turn it is, with material
  advantage when present. Analysis highlights the recommended move; move
  history uses aligned columns and an explicit empty state.

## Controls

The layout adapts to phones, tablets, and desktop screens. On a phone, tap a
piece and then its destination; you can scroll the page from the board without
starting a drag. Mode buttons and history controls have larger touch targets,
and the active mode's controls appear first below the board. Expand **PGN / FEN**
to import or export a game. The opening library fits the screen with separately
scrollable results and details, and keeps **Load & study** within reach.

| Action | How |
| --- | --- |
| Move a piece | Click source, then destination — or drag |
| Move using keyboard | Tab to the board; arrows focus squares; Enter/Space selects; Esc cancels |
| Navigate history | `←` / `→` outside the board and form fields, or the `« ‹ › »` buttons |
| Flip board | `f` or the `⇅` button |
| Reset | `↺` in the top bar |
| Analyze now | Engine card → **Analyze now** |
| Play engine's suggestion | Engine card → **Play best** |
| Switch coach | Coach card → **Hikaru** / **Mittens** |
| Open the opening library | Coach → Opening card → **Opening library** |

## Project layout

```
chess/
├─ index.html
├─ start.bat
├─ css/
│  ├─ tokens.css    # semantic colors, spacing, typography, shadows
│  ├─ styles.css    # structural layout and chessboard geometry
│  └─ interface.css # shared component styles and accessibility states
├─ js/
│  ├─ app.js        # UI, game state, modes
│  ├─ board-motion.js # pointer drag ghost and measured piece animation
│  ├─ coach.js      # rule-based explanations, mascots, move grading
│  ├─ openings.js   # curated opening library + transposition matcher
│  ├─ engine.js     # Stockfish UCI worker wrapper
│  ├─ evaluation.js # shared evaluation/chance conversion
│  ├─ mate.js       # bounded forced-mate proof for puzzle alternatives
│  └─ puzzles.js    # verified puzzle positions + solutions
├─ vendor/
│  ├─ chess.js      # chess.js 1.4.0 (rules, PGN, SAN)
│  └─ stockfish/    # Stockfish 19 "lite single" WASM build
└─ scripts/         # dev-only puzzle verification scripts
```

## Notes

- Analysis runs at full strength; Play mode applies the selected Skill Level.
- Higher analysis depths (18–22) have a 20-second search budget. The displayed
  depth is the completed search depth, which can be lower than the requested
  limit. Hash memory adapts to the reported device memory (16–64 MB).
- Coach grading uses estimated chance loss, with explicit handling for missed
  forced mates. When available it compares moves from the same MultiPV search;
  it does not replace deeper cached assessments with shallower ones. Tactical
  explanations use direct attack rays, including blockers and defended pieces.
- Coach explanations are generated locally from Stockfish and chess.js
  heuristics — no API key or network request is involved. Continuations are
  examples against strong resistance, and depend on search depth. Evaluation
  changes are not necessarily material lost; the win-chance figure is a
  conversion of the engine score, not a prediction of a particular player's result.
- Stockfish 19 "lite single" is single-threaded, so it needs no special
  `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy` headers.
- The engine is GPLv3 software (see the license header in the vendored file).
- If the engine dot stays red, make sure you opened the app via `http://`,
  not `file://`.

## Validation

Run the deterministic algorithm checks with Node.js:

```sh
node scripts/engine-test.mjs
node scripts/evaluation-test.mjs
node scripts/coach-test.mjs
node scripts/mate-test.mjs
```

With the app served and Chrome/Edge exposing CDP on port 9222, run
`node scripts/algorithms-browser.cjs`, `node scripts/coach-lesson-browser.cjs`,
and `node scripts/design-browser.cjs` for real Stockfish and interface checks.
Set `CHESS_URL` to test a different local or published address.
