# Gr8 Grid

An open-source block puzzle by [TR Solutions](https://trsolutions.dev/). The 8 is the 8x8 board.

![Gr8 Grid in play](docs/screenshot.png)

**Status:** Version 0.4.0 is live. Classic mode is built and tested. Director mode, where Claude reacts to how you play, is in progress. Sections below marked *planned* describe the agreed design, not shipped code.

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

## Distribution

Gr8 Grid is published as a public Claude artifact and listed on the [Gr8ful.Dev profile](https://claude.ai/u/gr8fuldev).

**Play it:** https://claude.ai/artifact/4xNzBSzr8Nire6Bs31577c

### How a player gets it

1. Open the link. On a phone it opens in the browser, not in the Claude app.
2. Sign in to Claude when asked. A free account is enough.
3. Play in the browser. From then on the game also appears under Artifacts in that person's Claude phone app, as shared with them. It is the original, not a copy, so they receive later updates.

### What we tested (10 December 2026)

Tested by the author with a second, free Claude account on a phone, and with the owner's paid account.

| Question | Result |
|---|---|
| Can a free account play? | Yes. |
| Is a sign-in needed? | Yes. The browser asked for one before play. |
| Does a tapped link open in the phone app? | No. It opened in the phone's browser. |
| Does the game reach the phone app at all? | Yes. After one visit while signed in, it is listed under Artifacts. |
| Do updates reach people who already have it? | Yes. A new version showed on the free account about two minutes after it was released. |
| Is the profile listing visible to another account? | Yes, on the website, once the listing had cleared review. |
| Can the profile or Explore be reached inside the phone app? | No. The phone app's tabs were Chat, Projects, Code and Artifacts, on both the free and the paid account. |
| Do links inside the game open in the app? | No. The app asks to open the website and hands the link to the browser. |

Not tested: the Claude desktop app, and whether someone with no Claude account at all can play.

### Things worth knowing

- **"Make your own"** on the artifact page creates a separate copy. A copy does not receive updates. Players do not need it.
- **The version line** on the start card and in the Menu is the reliable way to tell which build someone has. The app's "created" label for a visitor shows when the artifact was first made, not when it last changed.
- **Explore**, seen on the website the same day, is a small hand-picked showcase with no search, so a game outside it is found by link or from a profile.

### Releasing an update

1. Bump `version` in `package.json`.
2. Run `npm run test:all`. This rebuilds `docs/index.html`.
3. Publish `docs/index.html` to the artifact.
4. In the artifact's Share menu, open Profile and press "Update to latest version". Until this is pressed, visitors keep the previous version. The owner always sees the latest.
5. A profile update can show "Pending" for a short while. The direct link moved to the new version within minutes in our test.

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
