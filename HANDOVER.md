# Gr8 Grid handover

Written 10 December 2026, at the end of the first build session, and updated the same day after the second session built 0.5.0. Read this first, then `TODO.md`.

This file is written to stand alone. The next session may run on a different Claude model and will have no memory of the first one, so nothing here assumes it. Everything needed is in this repo: this file, `TODO.md`, `README.md` and the code.

## Where things stand

- **Built and tested:** version 0.5.0, one page with two modes, Classic and Drop, and a mode picker. All tests are green: 33 unit tests and browser tests for both modes on desktop and phone.
- **Published:** 0.5.0 is the artifact's latest version. The public link stays on 0.4.0 until Mark presses "Update to latest version". See "Release state" below.
- **Drop mode mock:** a separate private artifact, still live. Leave it until Mark says to retire it.
- **Not started:** Director mode (Claude reacts to the player), social sharing, geometric mode, 3D mode, the artifact index idea, the demo video.
- **Waiting on:** feedback from beta testers (link sent 10 December), and Mark playing 0.5.0.

## Release state

- 10 December 2026: Mark checked phone screenshots of the 8, 12 and 16 row wells and approved. 0.5.0 pushed to `main` and published to the Gr8 Grid artifact (artifact version `1796904506-0752`).
- The public link was left on 0.4.0 (`1796879145-7065`) until Mark plays 0.5.0 and presses "Update to latest version" in the Share menu. Check `get_artifact` for the current state; do not reuse these ids.
- GitHub refuses pushes whose author or committer is Mark's private email. Commits in this repo are authored and committed as `Claude <noreply@anthropic.com>`.

## What 0.5.0 did (second session, 10 December 2026)

- Drop rules ported unchanged from the mock into `src/core/drop.js`, on the seeded `rng.js`, with no DOM. 16 unit tests in `test/unit/drop.test.mjs`.
- One page: `src/ui/app.js` runs Classic and the mode switch, `src/ui/drop.js` runs Drop on the current mobile-first layout, and `src/ui/dom.js` holds the shared `onTap` rule and the cards. `html[data-mode]` shows only the current mode's parts.
- Mode picker on the start card and in the Menu. Drop's options (well height, landing guide) show only when Drop is picked.
- Drop daily board, always 12 rows.
- Separate bests: Classic keeps `best` and `daily`; Drop adds `dropBest` (one per height) and `dropDaily`. The last chosen height is `dropHeight`, the guide switch is `dropGuide`. All in the `gr8grid.v1` storage entry.
- Tall wells: the well's width is worked out from the screen height (`--chrome` in `styles.css` is the height of everything else), so taller wells get smaller blocks. On a 390 x 844 phone a 16-row well has cells of about 34px; on a 375 x 667 phone about 23px.
- Classic ghost: a one-line note on the start card, and tapping Ghost under the score opens the ghost's board. `game.js` keeps `shownRows` and `shownSkipped` beside `shown`, one round behind, catching up at game over.
- Browser tests: `test/e2e/drop.e2e.mjs` covers Drop, the mode picker, separate bests, the mode switch and the ghost board, on desktop (keyboard) and phone (touch, every well height). `classic.e2e.mjs` is unchanged and passes. Both check for zero Claude calls.
- `build.mjs` still builds only `docs/index.html`. `src/proto` was not brought over and the `drop-mode-mock` branch was not merged.

### Decisions Mark confirmed for 0.5.0

1. The game always opens on Classic.
2. Drop has no swaps-as-lives and no ghost. Drop does get a daily board.
3. Switching mode mid-game ends that game. Its score still counts towards that mode's best.
4. Classic keeps its storage keys, so testers keep their best. Drop gets its own best per well height, and the daily always uses 12 rows.
5. Tall wells shrink the blocks to fit the phone screen.
6. Classic gets a ghost note on the start card and a ghost board panel, in 0.5.0. The panel shows the board one round behind.

### Watch-outs that still apply

1. Use the `onTap` helper in `src/ui/dom.js` for every new button. Taps straight after a drag can produce no click on a phone.
2. Hard rules: no network calls, no personal data, storage wrapped in try/catch, no alert/confirm/prompt, one self-contained file, never wait on Claude to accept a move.
3. The game artifact is public. Call `get_artifact` for the current version id, and publish with `shared_live: "public"` and `artifact_title: "Gr8 Grid"`. Do not reuse ids from this file.
4. A republish leaves the public link on the old version. Tell Mark. He presses "Update to latest version" in the Share menu himself, after playing the new build.
5. The Share menu is only reachable through Mark's Chrome.
6. The Drop mode mock is a separate private artifact. Ask Mark before retiring it.
7. Ask Mark questions in plain words, one at a time. He decides; you propose.

## Where everything lives

| Thing | Location |
|---|---|
| Repo | https://github.com/mrichardsJBOIT/gr8-grid (public, MIT) |
| Live game | https://claude.ai/artifact/4xNzBSzr8Nire6Bs31577c |
| Artifact slug | `2006df62-bd0d-444c-98b7-513c636cc8b7` |
| Profile | https://claude.ai/u/gr8fuldev |
| Classic source | `main`: `src/core` (rules, solver, generator, game), `src/ui/app.js` |
| Drop source | `main`: `src/core/drop.js` (rules), `src/ui/drop.js` (page) |
| Built file | `docs/index.html` on `main`, the exact file that is published |
| Drop mode mock (old) | branch `drop-mode-mock`: `src/proto/drop.js`, `src/proto/drop.html`, built to `docs/drop-mock.html`. Superseded by 0.5.0; do not merge |
| Drop mode mock, playable | https://claude.ai/artifact/LxjzbLbvgwJkV2aXY5NAiB (private to Mark, titled "Gr8 Grid Drop mode mock", slug `a1a60988-fd4c-4660-8162-58027699da80`, published 10 December from commit `c1a17ff`) |
| To-do list | `TODO.md` |
| Launch copy | `LAUNCH.md` |
| Delivery findings | README, "Distribution" section |

## How to work on it

```sh
npm install
npx playwright install chromium   # only if the browser is missing
npm run test:all                  # build, 33 unit tests, browser tests for both modes
```

- The browser tests fail if either mode ever requests or calls Claude. Keep it that way.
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
| Classic | 0.5.0 | 8x8 board, three pieces a round, 37 pieces in 7 colour families, scoring and streaks, fair deals, three swaps as lives, hint, ghost score with a ghost board panel, daily board, light and dark themes, sound, vibration, mobile-first layout, best score saved in the browser, version marker, profile link |
| Drop | 0.5.0 | Falling numbered blocks, turn and swap, magic number 40 with near-miss bonus, row readout, well of 8, 12 or 16 rows sized to the screen, landing guide with toggle, celebration, speed-up every 4 lines, daily board (12 rows), best per well height, mobile-first layout, version marker. No lives, no ghost |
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

- Retire the Drop mode mock artifact and the `drop-mode-mock` branch now that 0.5.0 is out?
- In Drop, an upright four-long bar against the right wall cannot turn until it is moved one column left. This is how the mock works. Allow a bigger nudge?
- Should a swap come back for two lines at once, not three?
- Swap the profile tile picture for a mid-game board?
- Add a bonus for clearing a line that is all one colour?
- "More than eight levels" was read as well height. Confirm he did not mean speed levels.

## Suggested next steps, in order

1. Collect and triage beta tester feedback, for both modes.
2. Retire the Drop mode mock, with Mark's go-ahead.
3. Build Director mode one level at a time behind a mocked `sample` function, then test live in Mark's Chrome and on his free account.
4. Social: a copyable result and a challenge code, for both modes.

## Things that will trip you up

- **`drop-mode-mock` is behind `main` and superseded.** Drop now lives on `main`. Never merge the branch; it would bring back the two-page build and the old page.
- **Drop's well size is set in CSS** from the screen height. If anything is added above or below the well, raise `--chrome` in `styles.css` and rerun the phone checks in `drop.e2e.mjs`.
- **Taps after a drag.** In the emulated phone, a quick tap straight after a drag often produced no click. Buttons use the `onTap` helper in `src/ui/dom.js`, which acts on pointer release. Use it for any new button.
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
- The Drop mode mock artifact is a second, separate artifact. Drop is now in the game, so do not change the mock. Retire it with Mark's go-ahead.
- Start by running `npm run test:all` to confirm the build is green before changing anything.
- Read the "Decisions Mark has made" list before proposing design changes; those are settled.
- Before the first publish of a session, read the artifact tool's own guide and call `get_artifact` for the current version id. Do not reuse ids from this file.
- Before writing any Director mode code, call the artifact tool's `describe_capabilities` for `sample` and build to what it says on that day. On 10 December 2026 it offered three tiers (`quick`, `default`, `complex`), tool calls, and a consent prompt on the first call.

## Opening line for the next session

"Continue Gr8 Grid in github.com/mrichardsJBOIT/gr8-grid. Read HANDOVER.md, then TODO.md and README.md. Run npm install and npm run test:all and confirm it is green. Tell me where things stand in five lines, then ask me the open questions one at a time, and wait for my go-ahead before writing code."
