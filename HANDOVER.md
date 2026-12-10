# Gr8 Grid handover

Written 10 December 2026, at the end of the first build session. Read this first, then `TODO.md`.

This file is written to stand alone. The next session may run on a different Claude model and will have no memory of the first one, so nothing here assumes it. Everything needed is in this repo: this file, `TODO.md`, `README.md` and the code.

## Where things stand

- **Live:** Classic mode, version 0.4.0, public and listed on the Gr8ful.Dev profile.
- **Built but not merged:** Drop mode, a playable mock on the `drop-mode-mock` branch. Mark has not approved it yet.
- **Why the released game shows one mode:** only Classic is in the published game. Drop mode is playable only as its own private artifact (link below), so Mark can try it on his phone. There is no mode picker yet.
- **Not started:** Director mode (Claude reacts to the player), social sharing, geometric mode, 3D mode, the artifact index idea, the demo video.
- **Waiting on:** feedback from beta testers. Mark sent them the link on 10 December.

## Next session: merge Drop mode into the game (0.5.0)

Added 10 December 2026, evening. Mark has approved Drop mode as it stands in the mock and wants it merged. The build happens in Claude Code on the desktop app, which can publish to the artifact.

### Goal

One artifact offers both Classic and Drop, with a mode picker.

- Classic stays the default and plays exactly as it does in 0.4.0.
- Drop mode keeps everything in the mock: falling numbered blocks, turn and swap, magic number 40 with the near-miss bonus, row readout, well of 8, 12 or 16 rows, landing guide with its toggle, celebration, closable start card.
- A mode picker on the start card and in the Menu.
- A separate best score for each mode.
- Drop mode gets the same mobile-first look as Classic, and the version marker.
- Version 0.5.0.

### Mark's watch-outs

1. `drop-mode-mock` is behind `main`. Port the mock onto `main`; do not merge the branch. Expect conflicts in `scripts/build.mjs` (the mock builds two pages) and in the page markup.
2. The mock's page uses the old four-tile stats row. Rebuild Drop on the current layout.
3. Taps straight after a drag can produce no click on a phone. Use the `onTap` helper in `src/ui/app.js` for every new button.
4. Hard rules still apply: no network calls, no personal data, storage wrapped in try/catch, no alert/confirm/prompt, one self-contained file, and never wait on Claude to accept a move.
5. Do not change the settled decisions above without asking Mark.
6. The game artifact is public. Call `get_artifact` for the current version id, and publish with `shared_live: "public"` and `artifact_title: "Gr8 Grid"`. Do not reuse ids from this file.
7. A republish leaves the public link on the old version. Tell Mark when that happens. Mark presses "Update to latest version" in the Share menu himself, after he has played the merged game.
8. The Share menu is only reachable through Mark's Chrome.
9. The Drop mode mock is a separate private artifact. Leave it alone until the merged game is live, then ask Mark before retiring it.
10. Ask Mark questions in plain words, one at a time. He decides; you propose.

### Plan (about 5 hours)

1. **Drop rules into `src/core/drop.js`** (about 1 hour). Port the mock's rules unchanged: target 40, near-miss bonuses 150, 75, 40, 20, turn and swap, wells of 8, 12 and 16, numbers dealt to suit open rows, speed-up every 4 lines, scoring, game over. Use the seeded `rng.js` instead of `Math.random`. No DOM in core. Unit tests: turning (including at the walls), swapping, row clears, bonus at each distance from 40, the "needs" readout, dealt numbers within 1 to 9 and aimed at open rows, each well height, speed-up, game over.
2. **One page, two modes** (2 to 2.5 hours). A mode switch in `src/ui/app.js`; Classic's path unchanged, Drop gets its own renderer on the current layout (top bar, one-line score strip, full-width board, controls in thumb reach). Mode picker on the start card and in the Menu; Drop's options (well height, landing guide) show only for Drop. Every new button uses `onTap`. Port the landing guide, celebration, closable start card and sound as they are. Version marker in both modes. Separate best scores.
3. **One build, one file** (15 minutes). `build.mjs` builds only `docs/index.html`. `src/proto` is not brought over.
4. **Browser tests** (about 1 hour). Drop on desktop (keyboard) and phone size (touch): starts, a piece falls, turns, swaps, guide toggle, a row clears, game over, best score stored apart from Classic's. All existing Classic checks pass unchanged. The zero-Claude-calls check covers both modes.
5. **Release** (30 minutes). Bump to 0.5.0, run `npm run test:all`, update README, TODO and this file, push to `main`, publish to the game artifact. Then tell Mark the public link is still on 0.4.0.

Main risk: fitting the 12 and 16 row wells on a phone without scrolling. Proposed answer: size the cells to the screen height, and show Mark screenshots before release.

### Proposed decisions, waiting for Mark's confirmation

Confirm these with Mark before building on them.

1. The game always opens on Classic.
2. Drop has no swaps-as-lives, no ghost and no daily board, as in the mock.
3. Switching mode mid-game ends that game.
4. Classic keeps its current best-score storage key, so testers keep their best. Drop gets a new key.
5. Tall wells shrink the cells to fit the phone screen.

## Where everything lives

| Thing | Location |
|---|---|
| Repo | https://github.com/mrichardsJBOIT/gr8-grid (public, MIT) |
| Live game | https://claude.ai/artifact/4xNzBSzr8Nire6Bs31577c |
| Artifact slug | `2006df62-bd0d-444c-98b7-513c636cc8b7` |
| Profile | https://claude.ai/u/gr8fuldev |
| Classic source | `main`: `src/core` (rules, solver, generator, game), `src/ui` (page) |
| Built file | `docs/index.html` on `main`, the exact file that is published |
| Drop mode mock | branch `drop-mode-mock`: `src/proto/drop.js`, `src/proto/drop.html`, built to `docs/drop-mock.html` |
| Drop mode mock, playable | https://claude.ai/artifact/LxjzbLbvgwJkV2aXY5NAiB (private to Mark, titled "Gr8 Grid Drop mode mock", slug `a1a60988-fd4c-4660-8162-58027699da80`, published 10 December from commit `c1a17ff`) |
| To-do list | `TODO.md` |
| Launch copy | `LAUNCH.md` |
| Delivery findings | README, "Distribution" section |

## How to work on it

```sh
npm install
npx playwright install chromium   # only if the browser is missing
npm run test:all                  # build, 16 unit tests, browser tests
```

- The browser test fails if Classic ever requests or calls Claude. Keep it that way.
- Every dealt set must be fully placeable. The unit tests check this over thousands of deals.

## How to release

1. Bump `version` in `package.json`. It shows on the start card and in the Menu.
2. Run `npm run test:all`.
3. Commit and push to `main`.
4. Publish `docs/index.html` to the artifact. Get the current version id first with `get_artifact`. Because the artifact is public, every publish must pass `shared_live: "public"` and `artifact_title: "Gr8 Grid"`.
5. In Mark's Chrome, open the artifact, then Share, then Profile, and press "Update to latest version". Visitors stay on the old version until this is pressed. Mark's rule: ask him before pressing it.
6. No capability is declared on the artifact. Declare `sample` only when Director mode ships, and declare it before publishing the code that uses it.

## What is built, by mode

| Mode | State | Features |
|---|---|---|
| Classic | Live, 0.4.0, public | 8x8 board, three pieces a round, 37 pieces in 7 colour families, scoring and streaks, fair deals, three swaps as lives, hint, ghost score, daily board, light and dark themes, sound, vibration, mobile-first layout, best score saved in the browser, version marker, profile link |
| Drop | Mock, private artifact | Falling numbered blocks, turn and swap, magic number 40 with near-miss bonus, row readout, well of 8, 12 or 16 rows, landing guide with toggle, celebration, closable start card, speed-up every 4 lines. It lacks the mobile redesign, the lives display and the version marker |
| Director | Design notes only | `src/director/README.md` |
| Geometric, 3D | Ideas only | `TODO.md` |

## Decisions Mark has made

1. Every dealt set is fully placeable in some order, in every mode.
2. The rival is the local solver, shown as a ghost score. Claude does not play.
3. Generated challenges are in version one, built last, each proven solvable by the solver.
4. Director levels use Claude's tiers only, labelled Quick, Balanced and Deep. No model names.
5. Director call caps: 12, 20 and 24 per game.
6. Classic keeps no rotation, no undo, and refills only after all three pieces are placed. Mark likes the planning this forces.
7. Classic has three swaps that work like lives. One comes back for clearing three or more lines with one piece.
8. Drop mode is a second mode, the competitive one. Classic stays as the easy option.
9. In Drop mode: pieces turn and swap, the well is 8, 12 or 16 rows, the landing guide is faint snow plus a highlight and can be switched off, rows show what they need to reach 40, near misses score, numbers are dealt to suit open rows, and a magic line gets a celebration.
10. The "More by Gr8ful.Dev" link stays, even though it opens the browser.
11. No prompts for OpenClaw or any other agent. All work happens in the Claude session.

## Open questions for Mark

- Approve the Drop mode mock, or list changes.
- Should a swap come back for two lines at once, not three?
- Swap the profile tile picture for a mid-game board?
- Add a bonus for clearing a line that is all one colour?
- "More than eight levels" was read as well height. Confirm he did not mean speed levels.

## Suggested next steps, in order

1. Collect and triage beta tester feedback.
2. Get Mark's verdict on the Drop mode mock.
3. Merge Drop mode into the game: move its rules into `src/core` with unit tests, add a mode picker, a separate best score, and browser tests.
4. Build Director mode one level at a time behind a mocked `sample` function, then test live in Mark's Chrome and on his free account.
5. Social: a copyable result and a challenge code.

## Things that will trip you up

- **`drop-mode-mock` is behind `main`.** It was cut before swaps, the redesign and the version line. It also changes `scripts/build.mjs` to build two pages, and its page still uses the old four-tile stats row. Expect conflicts in `build.mjs` and `styles.css`.
- **Taps after a drag.** In the emulated phone, a quick tap straight after a drag often produced no click. Buttons use the `onTap` helper in `src/ui/app.js`, which acts on pointer release. Use it for any new button.
- **The Share menu is only reachable through Mark's Chrome.** The artifact tools cannot change sharing, and the cloud browser cannot open claude.ai.
- **GitHub.** The session's GitHub token could not create a repo; the repo was created through Chrome and then attached to the session for pushing.
- **Links inside the artifact** always open outside the app, after a prompt. There is no way to deep-link into the app from the page.
- **The phone app has no Explore or profile view**, on free or paid accounts. On a phone the game is reached by direct link, then from Artifacts.
- **The landing marker in Drop mode is not a rival.** Mark first read it as the ghost player. The ghost exists only in Classic, as a score.

## How Mark likes to work

- He decides; propose options and wait. Do not drop or change something he specified without asking.
- Critique before building. Be concise and direct.
- He often works by voice from his phone, so ask questions in plain words, one at a time.
- Tell him every time a republish has left the public link behind.

## If a different model picks this up

- Mark may build the next session with Claude Opus 5.5. Nothing in the repo depends on which model does the work: plain JavaScript, a standard npm build, and tests that say whether a change is safe.
- The Drop mode mock artifact is a second, separate artifact. If the mock changes, republish it to its own slug, not to the game's. It is private, so no `shared_live` is needed. Retire it once Drop mode is merged into the game, with Mark's go-ahead.
- Start by running `npm run test:all` to confirm the build is green before changing anything.
- Read the "Decisions Mark has made" list before proposing design changes; those are settled.
- Before the first publish of a session, read the artifact tool's own guide and call `get_artifact` for the current version id. Do not reuse ids from this file.
- Before writing any Director mode code, call the artifact tool's `describe_capabilities` for `sample` and build to what it says on that day. On 10 December 2026 it offered three tiers (`quick`, `default`, `complex`), tool calls, and a consent prompt on the first call.

## Opening line for the next session

"Continue Gr8 Grid in github.com/mrichardsJBOIT/gr8-grid. Read HANDOVER.md, especially "Next session: merge Drop mode into the game (0.5.0)", then TODO.md and README.md. Run npm install and npm run test:all and confirm it is green. Tell me where things stand in five lines, confirm the five proposed decisions with me one at a time, and wait for my go-ahead before writing code."
