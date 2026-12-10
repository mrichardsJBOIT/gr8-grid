# Contributing

Thanks for looking. A few ground rules keep the game honest.

- **Classic must stay free.** It makes no Claude calls and no network calls. The end-to-end test fails if it does.
- **The game loop never waits.** Rules, scoring and the solver are plain JavaScript in `src/core`, with no DOM access.
- **Every dealt set must be fully placeable.** If you change the generator or solver, the unit tests check this over thousands of deals.
- **Claude's output is data.** Validate it, never run it, and render it as plain text.
- **One file out.** `npm run build` must produce a single self-contained `docs/index.html`. Commit it with your change.
- **Original look and sound.** Do not copy the art, colours, sounds or names of other block puzzles.

Before opening a pull request, run `npm run test:all`.
