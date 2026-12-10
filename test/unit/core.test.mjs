import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyRows, canPlace, step, anyFit, countEmpty } from '../../src/core/board.js';
import { PIECES, byId } from '../../src/core/pieces.js';
import { mulberry32 } from '../../src/core/rng.js';
import { dealSet, piecesOf } from '../../src/core/generator.js';
import { fullyPlaceable, bestPlan } from '../../src/core/solver.js';
import { Game, newTrack, applyMove, MAX_SWAPS } from '../../src/core/game.js';

test('piece library is well formed', () => {
  assert.equal(new Set(PIECES.map((p) => p.id)).size, PIECES.length);
  for (const p of PIECES) {
    assert.ok(p.size >= 1 && p.size <= 9);
    assert.equal(p.masks.length, p.h);
    assert.ok(p.colour >= 1);
  }
});

test('placement respects bounds and overlap', () => {
  const rows = emptyRows();
  assert.ok(canPlace(rows, byId.sq3, 5, 5));
  assert.ok(!canPlace(rows, byId.sq3, 6, 5));
  assert.ok(!canPlace(rows, byId.h5, 0, 4));
  const after = step(rows, byId.sq2, 0, 0).rows;
  assert.ok(!canPlace(after, byId.dot, 1, 1));
  assert.ok(canPlace(after, byId.dot, 2, 2));
});

test('a full row and a full column clear together', () => {
  let rows = emptyRows();
  rows[0] = 0b01111111; // row 0 missing col 7
  for (let r = 1; r < 8; r++) rows[r] = 0b10000000; // col 7 filled below
  const res = step(rows, byId.dot, 0, 7);
  assert.equal(res.lines, 2);
  assert.deepEqual(res.fullRows, [0]);
  assert.deepEqual(res.fullCols, [7]);
  assert.equal(countEmpty(res.rows), 64);
});

test('scoring: cells, squared lines, streak and board-clear bonus', () => {
  const t = newTrack();
  t.rows[3] = 0b00011111;
  const a = applyMove(t, byId.h3, 3, 5); // completes row 3, board now empty
  assert.equal(a.lines, 1);
  assert.equal(a.gained, 3 + 10 * 1 * 1 * 1 + 150);
  t.rows[0] = 0b00111111;
  const b = applyMove(t, byId.h2, 0, 6);
  assert.equal(b.streak, 2);
  assert.equal(b.gained, 2 + 10 * 2 + 150);
  applyMove(t, byId.dot, 0, 0);
  applyMove(t, byId.dot, 0, 2);
  applyMove(t, byId.dot, 0, 4);
  assert.equal(t.streak, 0, 'streak resets after three placements without a clear');
});

test('the generator is deterministic for a seed and board', () => {
  const a = dealSet(emptyRows(), 1234, 7);
  const b = dealSet(emptyRows(), 1234, 7);
  assert.deepEqual(a.ids, b.ids);
});

test('a game never starts unwinnable: the first set is fully placeable for 2000 seeds', () => {
  for (let seed = 1; seed <= 2000; seed++) {
    const g = new Game({ seed, ghost: false });
    assert.ok(fullyPlaceable(g.me.rows, g.tray), `seed ${seed}`);
  }
});

test('fullyPlaceable finds orderings that need a clear first', () => {
  const rows = [0xff, 0xff, 0xff, 0xff, 0xff, 0x7f, 0x00, 0x00].map((x, i) => (i < 5 ? 0xfe : x));
  // rows 0-4 are full except col 0; row 5 full except col 7; rows 6-7 empty.
  const set = piecesOf(['sq3', 'dot', 'h2']);
  const seq = fullyPlaceable(rows, set);
  assert.ok(seq);
  assert.equal(seq.length, 3);
});

function playOut(seed, chooser, maxRounds = 150) {
  const g = new Game({ seed, ghost: false });
  const rng = mulberry32(seed ^ 0xabcdef);
  let deals = 1;
  assert.ok(fullyPlaceable(g.me.rows, g.tray));
  while (!g.over && g.round < maxRounds) {
    if (g.stuck) {
      // Nothing fits: spend a swap, as a player would have to.
      assert.ok(g.swap(g.tray.findIndex(Boolean)).ok);
      assert.ok(g.over || !g.stuck, 'a swap always leaves a piece that fits');
      continue;
    }
    const move = chooser(g, rng);
    const res = g.place(move.i, move.r, move.c);
    assert.ok(res.ok);
    if (res.dealt) {
      deals++;
      assert.ok(fullyPlaceable(g.me.rows, g.tray), `seed ${seed} round ${g.round}: dealt set must be fully placeable`);
    }
  }
  return { g, deals };
}

function randomMove(g, rng) {
  const options = [];
  g.tray.forEach((p, i) => {
    if (!p) return;
    for (let r = 0; r <= 8 - p.h; r++) for (let c = 0; c <= 8 - p.w; c++) if (g.canPlace(i, r, c)) options.push({ i, r, c });
  });
  return options[Math.floor(rng() * options.length)];
}

test('every dealt set is fully placeable through 150 random-play games', () => {
  let ended = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const { g } = playOut(seed, randomMove);
    if (g.over) {
      ended++;
      assert.ok(!g.tray.some((p) => p && anyFit(g.me.rows, p)));
    }
  }
  assert.ok(ended > 100, `random play should usually lose (ended ${ended})`);
});

test('following the hint never ends the game within 60 rounds', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const { g } = playOut(seed, (game) => game.hint(), 60);
    assert.ok(!g.over, `seed ${seed} ended at round ${g.round}`);
  }
});

test('the ghost plays the same sets and keeps a score', () => {
  const g = new Game({ seed: 99 });
  for (let i = 0; i < 30 && !g.over; i++) {
    const m = g.hint();
    g.place(m.i, m.r, m.c);
  }
  assert.ok(g.ghost.score > 0);
  assert.ok(g.ghost.shown <= g.ghost.score);
});

test('the ghost board on show is one set behind, and catches up at game over', () => {
  const g = new Game({ seed: 99 });
  assert.equal(g.ghost.shown, 0, 'before any set is played, nothing is shown');
  assert.deepEqual(g.ghost.shownRows, emptyRows(), 'the board on show starts empty');
  assert.ok(g.ghost.rows.some(Boolean), 'the ghost has already played the first set');
  let prevRows = g.ghost.rows.slice();
  let prevScore = g.ghost.score;
  let prevSkipped = g.ghost.skipped;
  let guard = 0;
  while (!g.over && guard++ < 400) {
    const m = g.hint();
    if (!m) { g.swap(g.tray.findIndex(Boolean)); continue; }
    const res = g.place(m.i, m.r, m.c);
    if (res.dealt && !g.over) {
      assert.deepEqual(g.ghost.shownRows, prevRows, 'shows the board from before this set');
      assert.equal(g.ghost.shown, prevScore);
      assert.equal(g.ghost.shownSkipped, prevSkipped);
      prevRows = g.ghost.rows.slice();
      prevScore = g.ghost.score;
      prevSkipped = g.ghost.skipped;
    }
    if (g.round > 40) break;
  }
  // Force the end: the board on show catches up with the ghost.
  g.me.rows.fill(0xff);
  g.swaps = 0;
  g._refresh();
  assert.equal(g.over, true);
  assert.deepEqual(g.ghost.shownRows, g.ghost.rows);
  assert.equal(g.ghost.shown, g.ghost.score);
  assert.equal(g.ghost.shownSkipped, g.ghost.skipped);
});

test('bestPlan places a whole set on an empty board', () => {
  const plan = bestPlan(emptyRows(), piecesOf(['sq3', 'h5', 'c3a']));
  assert.ok(plan.complete);
  assert.equal(plan.moves.length, 3);
});

test('a swap trades one piece, costs a swap, and keeps the offer fully placeable', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const g = new Game({ seed, ghost: false });
    const before = g.tray.map((p) => p.id);
    const res = g.swap(1);
    assert.ok(res.ok);
    assert.equal(g.swaps, MAX_SWAPS - 1);
    assert.notEqual(g.tray[1].id, before[1], 'the replacement is a different piece');
    assert.equal(g.tray[0].id, before[0]);
    assert.equal(g.tray[2].id, before[2]);
    assert.ok(fullyPlaceable(g.me.rows, g.tray), `seed ${seed}`);
  }
});

test('swaps are seeded: the same game gives the same replacement', () => {
  const a = new Game({ seed: 77, ghost: false });
  const b = new Game({ seed: 77, ghost: false });
  assert.equal(a.swap(0).piece.id, b.swap(0).piece.id);
});

test('swaps run out, and an empty slot cannot be swapped', () => {
  const g = new Game({ seed: 5, ghost: false });
  for (let k = 0; k < MAX_SWAPS; k++) assert.ok(g.swap(0).ok);
  assert.equal(g.swaps, 0);
  assert.equal(g.swap(0).ok, false);
  const h = new Game({ seed: 6, ghost: false });
  const m = h.hint();
  h.place(m.i, m.r, m.c);
  assert.equal(h.swap(m.i).ok, false);
});

test('when nothing fits, the game is stuck but not over while a swap remains', () => {
  const g = new Game({ seed: 9, ghost: false });
  // A board with single empty cells only, and three pieces that need more room.
  g.me.rows = [0xfe, 0xff ^ 0x10, 0xfd, 0xff ^ 0x40, 0xfb, 0xff ^ 0x02, 0xf7, 0xff ^ 0x80];
  g.tray = piecesOf(['sq3', 'h5', 'v5']);
  g._refresh();
  assert.equal(g.stuck, true);
  assert.equal(g.over, false);
  assert.equal(g.hint(), null);
  const res = g.swap(0);
  assert.ok(res.ok);
  assert.equal(g.stuck, false, 'the replacement fits');
  assert.ok(anyFit(g.me.rows, g.tray[0]));
  // With no swaps left, the same position is game over.
  const h = new Game({ seed: 9, ghost: false });
  h.me.rows = g.me.rows.slice();
  h.tray = piecesOf(['sq3', 'h5', 'v5']);
  h.swaps = 0;
  h._refresh();
  assert.equal(h.over, true);
});

test('clearing three lines with one piece earns a swap back, up to the maximum', () => {
  const g = new Game({ seed: 3, ghost: false });
  g.swap(0);
  assert.equal(g.swaps, MAX_SWAPS - 1);
  g.me.rows = [0, 0, 0, 0, 0, 0x1f, 0x1f, 0x1f]; // three rows missing cols 5-7
  g.tray = piecesOf(['sq3', 'dot', 'dot']);
  const res = g.place(0, 5, 5);
  assert.equal(res.lines, 3);
  assert.equal(res.earnedSwap, true);
  assert.equal(g.swaps, MAX_SWAPS);
  g.me.rows = [0, 0, 0, 0, 0, 0x1f, 0x1f, 0x1f];
  g.tray = piecesOf(['sq3', 'dot', 'dot']);
  assert.equal(g.place(0, 5, 5).earnedSwap, false, 'never above the maximum');
  assert.equal(g.swaps, MAX_SWAPS);
});
