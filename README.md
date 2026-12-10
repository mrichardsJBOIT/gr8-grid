# Gr8 Grid

An open-source block puzzle by [TR Solutions](https://trsolutions.dev/). The 8 is the 8x8 board.

![Gr8 Grid in play](docs/screenshot.png)

**Status:** Classic mode is built and tested. Director mode, where Claude reacts to how you play, is in progress. Sections below marked *planned* describe the agreed design, not shipped code.

## How to play

- Each round offers three pieces. Drag them onto the board. Pieces do not rotate.
- A full row or column clears.
- You have three swaps per game. A swap trades an offered piece for a new one. They work like lives: if no piece fits, a swap keeps the game going. Clearing three or more lines with one piece earns a swap back, up to three.
- The game ends when no offered piece fits and no swap is left.
- Keyboard: `1` `2` `3` pick a piece, arrows move it, `Enter` places it, `S` swaps the picked piece, `H` shows a hint, `Esc` puts it back.
- Touch: drag a piece, or tap a piece, tap the board to position it, and tap again to place it. Tap the round button on a piece to swap it.

**Scoring.** One point per cell placed. Clearing `n` lines at once scores `10 x n x n x streak`. The streak grows with each clear and resets after three placements without one. Emptying the board adds 150.

**Fair deals.** A local solver checks every set before it is dealt: all three pieces can be placed in some order on your board. If you get stuck, it came from a placement, not from the deal.

**Ghost.** The same solver plays your pieces on its own hidden board. Its score is the number to beat. It skips a piece that does not fit its board, and it has no swaps.

**Daily.** The daily game uses the date as its seed, so everyone starts from the same pieces. Later sets can differ, because each set is checked against your own board.

## Modes

| Mode | Cost | What runs |
|---|---|---|
| Classic (default) | Free. No Claude calls, nothing sent anywhere. | Seeded generator, rule-based difficulty curve, local solver for hints, fairness and the ghost. |
| Director (*planned*) | Uses the player's own Claude plan. | Claude chooses the character of upcoming piece sets and says why. Three levels: Quick, Balanced, Deep, capped at 12, 20 and 24 calls per game. |

### How the AI director works (*planned*)

- The game loop is plain JavaScript and never waits on Claude to accept a move.
- Claude is reached only through `window.claude.use("sample")`, which runs on the viewer's own Claude account and may be unavailable. Opened directly or on GitHub Pages, only Classic is offered.
- Calls run between rounds. Claude returns a small JSON decision through a tool call. Code validates it (the pieces exist, the set fits, difficulty is within limits) and falls back to the seeded generator if the answer is late, invalid or refused.
- A failed, refused or rate-limited call drops the game to Classic rules for the rest of that game, and says so on screen.
- No free text from the player is ever sent.

## Build

```sh
npm install
npm run build      # writes docs/index.html, one self-contained file
npm test           # unit tests for rules, generator and solver
npm run test:e2e   # Playwright: mouse, keyboard, touch, zero Claude calls
```

`docs/index.html` has all markup, styles, script and fonts inlined. It loads nothing else and makes no network calls. Open it directly, or serve `docs/` with GitHub Pages.

## Publish as a Claude artifact

1. Run `npm run build`.
2. In a Claude session, publish `docs/index.html` as an artifact titled "Gr8 Grid".
3. Declare only the `sample` capability (needed for Director mode; Classic needs none).
4. The artifact starts private. Sharing it, adding it to a profile and updating the public version happen in the artifact's Share menu.

## Source layout

| Path | What it holds |
|---|---|
| `src/core/pieces.js` | Piece library |
| `src/core/board.js` | Board maths on row bitmasks: placement, clears |
| `src/core/rng.js` | Seeded random numbers |
| `src/core/generator.js` | Piece generator, difficulty curve, fairness guarantee |
| `src/core/solver.js` | Board evaluation, full-placement search, beam-search planner |
| `src/core/game.js` | Game state, scoring, game over, ghost |
| `src/director/` | Director mode (*planned*) |
| `src/ui/` | Page template, styles, input, sound, storage |
| `scripts/build.mjs` | Single-file build |
| `test/` | Unit and end-to-end tests |

## Licence

MIT. See [LICENSE](LICENSE).
