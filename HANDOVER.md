# Gr8 Grid handover

Written 10 December 2026, at the end of the first build session. Read this first, then `TODO.md`.

This file is written to stand alone. The next session may run on a different Claude model and will have no memory of the first one, so nothing here assumes it. Everything needed is in this repo: this file, `TODO.md`, `README.md` and the code.

## Where things stand

- **Live:** Classic mode, version 0.4.0, public and listed on the Gr8ful.Dev profile.
- **Built but not merged:** Drop mode, a playable mock on the `drop-mode-mock` branch. Mark has not approved it yet.
- **Why the released game shows one mode:** only Classic is in the published game. Drop mode is playable only as its own private artifact (link below), so Mark can try it on his phone. There is no mode picker yet.
- **Not started:** Director mode (Claude reacts to the player), social sharing, geometric mode, 3D mode, the artifact index idea, the demo video.
- **Waiting on:** feedback from beta testers. Mark sent them the link on 10 December.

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

"Continue Gr8 Grid. Read HANDOVER.md and TODO.md in github.com/mrichardsJBOIT/gr8-grid, tell me where things stand in five lines, then ask me for the tester feedback and my verdict on the Drop mode mock."
