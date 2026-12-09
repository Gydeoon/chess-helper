# Chess Helper design implementation

## Context and goals

Apply the warm, dark surfaces, green actions, consistent typography, and accessible interactions from DESIGN.md and SKILL.md to Chess Helper while keeping its local analysis and bottom-side coaching workflows.

This application retains its own product name and local, account-free behavior. The source's inferred authenticated dashboard audience and extracted component counts describe its reference site, not this application.

## Design tokens and foundations

The latest polish uses a single sidebar surface with section dividers, flat actions, and underlined mode navigation. Coach must separate **Idea**, **Compare**, and **Explore** through a labeled view group; only the selected content must be visible. The primary action names the suggested move. Positional background and follow-up details are expandable, and user-opened details should survive a refresh of the same lesson. Decorative emoji, avatar bubbles, and repeated boxed sections must not dominate the reading surface. Core board pieces and controls use local SVG assets, with no external font or image request.

Board moves use a short 180ms translation; ordinary hover states use 160ms. Motion must respect reduced-motion preferences. The board should fit the desktop viewport together with its status and history controls; its maximum width is 640px and the sidebar width is 400px. Mobile controls must keep their 44px touch targets. Analysis settings are disclosed on demand. All three continuation alternatives remain available in Compare and all four lines remain available in Explore.

Piece movement must use measured board pixels rather than guessed square percentages. A pointer drag must lift one centered SVG ghost above the board, keep the source piece as a low-opacity origin marker, highlight only legal destinations, and return the ghost smoothly when the drop is illegal. The selected-piece tap flow must remain available on touch; an unselected board touch must continue to scroll. Successful moves must animate captures, en passant, castling's two pieces, promotions, and backward history navigation without duplicating pieces. Pointer capture, Escape, blur, resize, scroll, and hidden-tab transitions must cancel safely. The motion layer must respect `prefers-reduced-motion`.

The palette uses sage accents, warm ivory squares, and muted green surfaces. Player rows above and below the board must follow orientation, current turn, and mode. Material badges must derive from the displayed position (pawn 1, knight/bishop 3, rook 5, queen 9); they must not imply an engine evaluation. Rows must reserve space for the turn indicator so turns do not shift the layout. The desktop grid must contract together with the board when viewport height limits its size, preserving the gap to the sidebar.

Analysis must emphasize the recommended SAN move and White-centric evaluation. Alternatives should use compact rows with a continuation and percentage difference. Their full estimated chances remain available to assistive technology and via row tooltips. Move history must show a clear empty state until the first move, then display aligned White/Black columns and expose the current step with `aria-current`. Native disclosure controls must keep keyboard behavior and show consistent chevrons.

Game Review must be user-initiated and analyze each recorded ply without changing the live game. It must present per-color estimated accuracy, move counts for Book, Brilliant, Great, Best, Excellent, Good, Inaccuracy, Mistake, and Blunder, a cancellable progress state, a category filter, and a reason for each grade. Selecting a reviewed move must navigate to that position. New moves, imported games, resets, and puzzle loads must invalidate stale grades; history navigation must retain valid grades. Accuracy and exceptional labels must be clearly described as local estimates, not official Chess.com metrics. Brilliant must require a best move plus a verified material sacrifice with a concrete evaluation payoff; Great must require a best move that was forced, leads to forced mate, or decisively separates from the next candidate. The review must not run automatically after every move.

- `css/tokens.css` owns foundation values and semantic tokens. Components must reference semantic color tokens. `css/styles.css` owns structural layout; `css/interface.css` applies component presentation and interaction rules.
- Typography must use `--font-family-primary`, the system font stack, and the documented 12/14/17/22/36/42px scale. Reading text uses `--line-height-reading`. Mobile form text uses the named 16px input token to prevent iOS zoom.
- Spacing must use the 2/4/8/12/16/24/32/48px scale. The extracted `space.7=325.5px` is treated as a source-page measurement and normalized to 32px for reusable spacing.
- Base, canvas, panel, raised, and inset surfaces must use their semantic tokens. White is primary text. The source's dark secondary text value is inappropriate on its dark panels; `--color-text-secondary` and `--color-text-muted` supply readable lighter tones.
- Actions must use accent, hover, pressed, and accent-ink tokens. Error, warning, focus, board, and evaluation colors have independent roles.
- The sidebar and dialogs use `--radius-panel` (16px), boards use `--radius-sm`, and controls use `--radius-xs`. Section surfaces and actions are flat. Only boards and dialogs use depth shadows. The general transition token is 300ms; controls use the named 160ms fast token. Reduced-motion preferences must disable animation and transitions.
- The original source documents must remain unchanged. Existing layout aliases map to semantic tokens so older structural rules can migrate incrementally. New component rules must not add hardcoded colors or local font/spacing exceptions.
- `js/board-motion.js` owns pointer capture, drag ghosts, measured piece transitions, capture fades, and cancellation. `app.js` owns chess legality and state; the motion layer must never commit a move itself.

## Component-level rules

The evaluation rail must use the same logistic chance conversion as the analysis rows. Values must remain White-centric after a board flip, preserve two decimal places for ordinary scores, include the positive sign, and distinguish mate from pawn evaluations. Its 48px width must contain signed values without clipping. White's segment and label must follow White's physical side when flipped. The center tick marks equal chances. Before analysis, the rail must show an unavailable state instead of claiming a zero evaluation. Accessible labels must explain the score's perspective and the estimated nature of the percentage.

| Family | Anatomy and variants | Interaction and responsive behavior |
| --- | --- | --- |
| Navigation | Brand, mode group, reset/flip actions | Must use native buttons and expose the selected mode through `aria-pressed`. Pointer, touch, Enter, and Space must activate them. Mode controls span a row on phones. |
| Actions | Primary green button, secondary bordered button, icon button | Must have a visible label or descriptive accessible name. Default, hover, focus-visible, and active states use shared tokens. Disabled controls must use native `disabled`, muted text, and no action shadow. Touch controls target at least 44px. |
| Engine card | Heading, text status and dot, options, action group, results | Must expose loading with `aria-busy` and a text status. Errors must use text plus an error border; color alone is insufficient. Result rows wrap notation and preserve the existing stable ranking. The worker determines loading/error states rather than decorative delays. |
| Game Review | Review/cancel action, progress, two player summaries, accuracy, category filters, graded move list | Must review only on request, expose progress as a status, support cancellation, and keep the game unchanged. Accuracy must be labeled estimated. Grade filters must use buttons with `aria-pressed`; each graded move must expose its label and reason and navigate to its history position. Stale results must clear after game changes. Touch targets must be at least 44px, and the panel must stack at 360px. |
| Chessboard | 64 square buttons, pieces, coordinates, legal destinations, check/last/selected states | Must support pointer selection, touch selection, and desktop drag. Keyboard uses a single Tab stop, arrows to focus adjacent visible squares, Enter/Space to select or move, Home/End for row ends, Ctrl+Home/End for board ends, and Escape to clear selection. Squares must announce coordinate, piece, selection, and legal destination. Focus movement must follow displayed orientation. Inactive/game-over boards remain inspectable but must not accept moves. Square dimensions follow the eight-column board, including on narrow screens. |
| Coaching | Side badge, persona group, speech, explanation blocks, comparisons, study board, question | Must retain bottom-side coaching and one main move plus up to three legal alternatives. Persona and continuation controls expose selection. Details use native `details`/`summary`. Long explanations must wrap. Study controls must leave the actual game unchanged. The study board is a labeled diagram, not an interactive move-entry board. |
| Forms | Visible or accessible label, control, help/error text | Must keep a visible border, legible placeholder, focus ring, and descriptive inline error. Invalid FEN/PGN must set `aria-invalid`, reference an error with `aria-describedby`, and preserve the current game. Editing must clear the previous error. Read-only FEN remains selectable. |
| Opening library | Labeled modal, search, filters, result list, detail pane, load action | Must support keyboard/pointer/touch, expose selected filters and entries, trap focus, close on Escape, and restore focus. Background must be inert. Empty searches must show an explicit empty state. Mobile search must not automatically open the keyboard; close receives focus. Results and details scroll independently. |
| Promotion | Labeled modal, four named choices, cancel | Must focus the first choice, keep background controls inert, trap Tab/Shift+Tab, close on Escape/cancel, and restore focus. Promotion must not occur until a choice is activated. |
| Notifications | Toast, inline error, status, empty-state text | Must use concise action-specific wording. Status and errors must be announced through live regions. Warnings and errors must include text. Empty states must tell users what is missing. |

Loading and error states belong to the owning asynchronous card or form; simple buttons must not invent independent loading/error modes without an underlying operation. The owning card must communicate that state. Controls that cannot perform an action must be disabled.

Desktop uses a board column and a 400px sidebar within a 1200px maximum container. At 940px and below, the sidebar follows the board. At 680px and below, padding and headings shrink using existing tokens and safe-area insets. Compact landscape keeps two columns where space permits. Every family must avoid horizontal page overflow at 320px; dialogs must remain inside the viewport. Long notation, evaluations, and explanation text must wrap or scroll inside their own containers.

## Accessibility requirements and testable acceptance criteria

The target is WCAG 2.2 AA; the checks below cover implemented interactions and do not constitute a complete conformance audit.

- Text must reach 4.5:1 contrast for ordinary text, or 3:1 for large text. Interactive boundaries and focus indicators must reach 3:1 against adjacent surfaces. Check semantic text/surface and border/surface pairs, including accent buttons and board coordinates.
- A keyboard-only user must be able to select e2, move to e4, select a promotion, search/load an opening, and inspect a coach continuation without using a pointer.
- Exactly one square must have `tabindex="0"`; all other board squares must use `-1`. Arrow keys within the board must not change move history. History shortcuts outside inputs and the board must continue to work.
- Focus must remain visible and unobscured. Opening and promotion dialogs must cycle focus within themselves, block background interaction, and restore focus after dismissal.
- Selected modes, personas, filters, openings, and continuations must expose their state to assistive technology. Colors must not be their only state indicator.
- A keyboard user must be able to start/cancel a review, filter grades, clear a filter, and open a graded move; filter buttons must update `aria-pressed`. A completed review must grade exactly the recorded ply count, and changing the game must clear the report.
- Invalid imports must expose an inline, associated error and preserve FEN. Errors must clear when the user edits the field. Empty library searches must expose a readable message.
- Reduced-motion emulation must produce no component animation or transitions. Forced-colors mode must retain a visible focus ring and chessboard context.
- At 320/390/768/1280px, pages must have no horizontal overflow; boards must remain square; coach alternatives and modal actions must remain reachable.

## Content and tone standards

Content should be concise, confident, and specific to the decision. Visible UI remains in English to match the application.

- Use “Choose a promotion piece”, with choices such as “Promote to queen”.
- Use “This FEN is invalid. Check its six fields and that both kings are present.” rather than an unexplained “Error”.
- Use “No opening matches that search.” for an empty result.
- Coaching must distinguish a close evaluation from a mistake and an evaluation loss from material actually lost.
- Review copy should say “Estimated accuracy” and explain that Brilliant/Great are conservative local labels; it must not claim official Chess.com rating equivalence.

## Anti-patterns and prohibited implementations

- Components must not introduce competing accent palettes, decorative gradients on the canvas, hidden focus outlines, or unreadable secondary text.
- Clickable chess squares must not be unlabeled mouse-only divs. Glyph-only buttons must have accessible names.
- Dialogs must not leave keyboard focus in the background or hide their only dismissal control on small screens.
- Board study interactions must not commit moves to the live game, and flipping the board must not produce recommendations for the wrong coached side.
- Extracted reference measurements and audience assumptions must not override this application's actual layout or workflows.
- New styles should extend shared tokens and component selectors instead of appending isolated overrides. Structural legacy rules should be migrated when their geometry changes.

## QA checklist

- [ ] Confirm semantic colors, system typography, spacing, radii, and action shadows in the browser.
- [ ] Check default, hover, focus-visible, active, disabled, loading, and error behavior at the relevant control or owning component.
- [x] Verify contrast pairs, including text, form borders, coordinates, and focus indicators (37 token pairs in `scripts/design-browser.cjs`).
- [x] Play a legal move using keyboard, touch, and mouse; check history shortcuts outside the board.
- [x] Verify promotion and opening focus traps, Escape, focus restoration, and inert backgrounds.
- [x] Verify Review scoring, accuracy, book recognition, cancel, category filtering, move navigation, and stale-result invalidation.
- [x] Verify invalid import handling and clearing errors on edit.
- [x] Verify empty opening results and load behavior.
- [x] Verify reduced motion and inspect forced-colors focus.
- [x] Run coach browser checks for both colors and all four continuation choices.
- [x] Inspect desktop/mobile screenshots and run responsive regression checks, including narrow portrait and landscape.
- [x] Verify centered pointer drag, source ghost, legal target, illegal return, captures, en passant, castling, undo, flip, promotion, touch scroll, and reduced motion.

Verification uses `node scripts/design-browser.cjs`, `node scripts/coach-lesson-browser.cjs`, and the existing responsive browser checks against a local HTTP server and Chrome debugging port 9222. These checks cover the implemented flows and sampled colors; a full screen-reader and WCAG audit remains separate.
