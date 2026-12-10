# Launch copy for Gr8 Grid

Covers the Classic release. Update it when Drop mode and Director mode ship.

## Explore listing

**Title:** Gr8 Grid

**Description (recommended):**

A block puzzle on an 8x8 board. Drag three pieces at a time, fill rows and columns to clear them, and chain clears for a streak. Every deal is checked to be fair, and three swaps work like lives. Free and open source, by TR Solutions.

**Alternative 1, shortest:**

Drag pieces onto an 8x8 grid and clear full rows and columns. Fair deals every round, three swaps as lives, a solver ghost to beat, and a daily board. Open source, by TR Solutions.

**Alternative 2, the ghost:**

A solver ghost plays the same pieces you do on a hidden board, and its score is the one to beat. Place three pieces at a time on an 8x8 grid, clear lines, keep your streak, and spend your three swaps with care. An open-source block puzzle by TR Solutions.

**Alternative 3, for builders:**

An open-source block puzzle by TR Solutions, built in Claude. 8x8 board, three pieces at a time, no rotation, three swaps. Plays by touch, mouse or keyboard. The source, tests and single-file build are on GitHub.

## Launch post

I built a small block puzzle and put it on Claude as an artifact. It's called Gr8 Grid.

It's the familiar kind: an 8x8 board, three pieces at a time, fill a row or a column and it clears. A few things I did differently:

- Every set of pieces is checked by a solver before you see it, so there is always a way to place all three. If you get stuck, it was your placement, not the deal.
- You get three swaps a game. They work like lives.
- A ghost plays the same pieces on a hidden board, so there is a score to beat.
- No rotation and no undo. That turned out to be most of the fun.

It's free to play and makes no AI calls. The code is MIT licensed on GitHub, tests included.

Next I'm working on a mode where Claude watches how you play and shapes the game around you, and a faster falling-block mode with numbers on the pieces.

Play it: https://claude.ai/artifact/4xNzBSzr8Nire6Bs31577c
Source: https://github.com/mrichardsJBOIT/gr8-grid

I built it with Claude in one long session, mostly by talking. Happy to share how that went if anyone is curious.
