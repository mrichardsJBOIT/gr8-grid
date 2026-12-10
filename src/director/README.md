# Director mode (planned)

Nothing in this folder is wired into the build yet. Classic mode must never import from here.

Agreed design:

- Reach Claude only through `window.claude.use("sample")`, which may resolve to `null`.
- Three levels mapped to the capability's tiers: Quick (`quick`), Balanced (`default`), Deep (`complex`).
- Per-game call caps: 12, 20 and 24.
- One merged call returns the plan for upcoming sets plus a one-line note saying why.
- Every decision is validated by `src/core` before it is used. Late, invalid or refused answers fall back to the seeded generator.
