# Gr8 Grid to-do list

Updated 10 December 2026, after the 0.5.0 build.

## Done

- Repo created, MIT licence, README and CONTRIBUTING.
- Classic mode: rules, scoring, fair deals, solver hint, ghost score, daily seed, light and dark themes, touch, mouse and keyboard.
- Classic swaps: three per game, used like lives, with one earned back for clearing three or more lines at once.
- Classic published as a private Claude artifact titled "Gr8 Grid".
- Mobile-first redesign of Classic: slim top bar, one-line score strip, full-width board, pieces in thumb reach, everything else behind a Menu.
- Tests: 16 unit tests and a Playwright end-to-end test that fails if Classic ever requests or calls Claude.
- Single-file build to `docs/index.html`.
- Drop mode mock on the `drop-mode-mock` branch: falling numbered blocks, turn and swap, 8, 12 or 16 rows, landing guide with a toggle, "needs" readout, near-miss bonus, numbers dealt to suit open rows, magic-line celebration.
- 0.5.0: Drop mode merged into the game beside Classic, with a mode picker on the start card and in the Menu. Rules in `src/core/drop.js` with 16 unit tests. Drop daily board (always 12 rows). Separate Drop best for each well height and for the daily. Tall wells shrink the blocks to fit a phone screen. Browser tests for Drop on desktop and phone, and the zero-Claude-calls check covers both modes.
- 0.5.0: Classic ghost explained on the start card, and a ghost board panel opened by tapping Ghost under the score. It shows the ghost's board one round behind.

## Public release

- [x] Explore listing and launch post written (see LAUNCH.md).
- [x] Artifact shared with anyone who has the link.
- [x] "Show on profile" switched on for @gr8fuldev. The listing has cleared review.
- [x] Listing confirmed on the profile from a second, free account (10 December).
- After each republish, press "Update to latest version" in the Share menu. Tested 10 December: the update reached a free account in about two minutes.
- Delivery route, tested with a free account: a tester opens the link once and signs in, and the game then appears in their Claude app as shared with them. A free account is enough.
- [x] Link sent to beta testers.
- [ ] Beta testers: collect what they report.
- [ ] Switch on GitHub Pages for `docs/` on `main`.
- [ ] Record a short demo video of a game, once the look is settled.
- [ ] Decide whether a swap should come back for two lines at once, not three.
- [ ] Idea: a bonus for clearing a line that is all one colour.
- [ ] Post the launch post.

## Drop mode (second mode, the competitive one)

- [x] Mark approved the mock (10 December).
- [x] Build it into the game as a second mode beside Classic, with a mode picker.
- [x] Move its rules out of the mock into `src/core` with unit tests.
- [x] Add it to the end-to-end test, including the zero-Claude-calls check.
- [x] Separate best score for Drop mode, one per well height, plus the daily.
- [x] Daily board for Drop (12 rows).
- [ ] Mark to play 0.5.0, then press "Update to latest version" in the Share menu.
- [ ] Retire the Drop mode mock artifact, with Mark's go-ahead.
- [ ] Delete the `drop-mode-mock` branch once the mock artifact is retired, with Mark's go-ahead.
- [ ] Ask Mark: an upright four-long bar against the right wall cannot turn until moved one column left (as in the mock). Allow a three-column nudge?
- [ ] Optional, later: a second, smaller well where the solver plays the same pieces as a rival (Mark kept the ghost out of 0.5.0).

## Director mode (uses the player's own Claude plan)

- [ ] Level 1, Quick: commentary and a short post-game review. Cap 12 calls a game.
- [ ] Level 2, Balanced: adaptive piece director with a visible note, coach explanations, dares. Cap 20.
- [ ] Level 3, Deep: style profile, generated challenges, deep review with the ghost comparison. Cap 24.
- [ ] Build each level behind a mocked `sample` function first, then test live in Mark's Chrome.
- [ ] Disclosure before the first call, running call counter, drop to Classic on any failure.
- [ ] "How the AI works" panel: modes, levels, caps, and exactly what is sent.
- [ ] Declare the `sample` capability on the artifact.
- [ ] Test live Claude with an account outside Mark's organisation before promoting it.
- [ ] In Drop mode, let the director set the target number.

## Social

- [ ] Copyable result after a game, for pasting to friends.
- [ ] Challenge code: a friend plays the same seed and tries to beat the score.
- [ ] Daily board result that can be shared.
- [ ] Later, and outside the current brief: leaderboards or live head-to-head. These need a database or live-room capability, which the brief ruled out along with personal data.

## Artifact index idea (separate from the game)

- [ ] Read through the existing gr8ful.dev site and blog before planning anything.
- [ ] Write one post or page there, "Claude artifacts worth playing", reviewing ten to twenty shared artifacts, Gr8 Grid among them.
- [ ] See whether it draws visitors or submissions before building a directory.
- [ ] Read the Software Directory Terms and the rules on using the Claude name before any monetising.
- Notes: Claude's own Explore page has no search, about 25 to 30 hand-picked artifacts, and no games category (seen 10 December 2026). There is no public list of shared artifacts to draw from, so a directory would rely on submissions.

## Experimental modes (each mocked first)

- [ ] Geometric mode: shapes with spikes and sockets on a hex or triangle grid, in the spirit of molecules docking.
- [ ] 3D mode: a cube the player can turn, in the spirit of a Rubik's cube.

## Small fixes

- [ ] Classic: review the tint of the placement preview against placed blocks.
