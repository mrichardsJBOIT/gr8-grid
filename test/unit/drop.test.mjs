import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DropGame, TARGET, MAGIC_BONUS, HEIGHTS, DROP_W, bonusFor, speedLevel, dropInterval, splitTotal, rotated, SHAPES, shapeCells,
} from '../../src/core/drop.js';
import { mulberry32 } from '../../src/core/rng.js';

// A piece with chosen numbers, for setting up exact situations.
const piece = (rows, digits, at = { r: 0, c: 0 }) => {
  const cells = shapeCells({ rows });
  const h = rows.length;
  const w = Math.max(...rows.map((x) => x.length));
  return { cells, digits, colour: 1, h, w, r: at.r, c: at.c };
};

// Fill row r of the well with numbers, leaving cells marked 0 empty.
const setRow = (g, r, nums) => nums.forEach((v, c) => { g.val[r * DROP_W + c] = v; g.col[r * DROP_W + c] = v ? 1 : 0; });

test('each well height builds; anything else is refused', () => {
  for (const h of HEIGHTS) {
    const g = new DropGame({ seed: 7, height: h });
    assert.equal(g.H, h);
    assert.equal(g.val.length, DROP_W * h);
    assert.ok(g.cur && g.next, 'a piece is falling and one is waiting');
    assert.equal(g.over, false);
  }
  assert.throws(() => new DropGame({ height: 10 }));
});

test('the same seed deals the same pieces, so a daily well is shared', () => {
  const a = new DropGame({ seed: 20261210, height: 12 });
  const b = new DropGame({ seed: 20261210, height: 12 });
  for (let k = 0; k < 30; k++) {
    assert.deepEqual(a.cur.cells, b.cur.cells);
    assert.deepEqual(a.cur.digits, b.cur.digits);
    a.hardDrop();
    b.hardDrop();
    if (a.over) break;
  }
  const c = new DropGame({ seed: 1, height: 12 });
  const d = new DropGame({ seed: 2, height: 12 });
  const seq = (g) => { const out = []; for (let k = 0; k < 8 && !g.over; k++) { out.push(g.cur.digits.join()); g.hardDrop(); } return out.join('|'); };
  assert.notEqual(seq(c), seq(d), 'different seeds give different games');
});

test('dealt numbers are always 1 to 9', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const g = new DropGame({ seed, height: 8 });
    while (!g.over && g.pieces < 60) {
      for (const p of [g.cur, g.next]) for (const d of p.digits) assert.ok(Number.isInteger(d) && d >= 1 && d <= 9, `digit ${d}`);
      if (g.pieces % 3 === 0) g.move(g.pieces % 2 ? -3 : 3);
      g.hardDrop();
    }
  }
});

test('numbers are aimed at an open row', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const g = new DropGame({ seed, height: 8 });
    // Bottom row: seven cells summing to 33, so it needs exactly 7 in one gap.
    setRow(g, 7, [5, 5, 5, 5, 5, 4, 4, 0]);
    const p = g.newPiece();
    const aim = g.aimDigits(p);
    assert.equal(aim.row, 7);
    assert.equal(aim.cells.length, 1, 'one gap takes one number');
    assert.equal(p.digits[aim.cells[0]], 7, 'the number fills the row to the target');
  }
  // Two gaps needing 17: a piece covering both gets exactly 17 between them.
  for (let seed = 1; seed <= 300; seed++) {
    const g = new DropGame({ seed, height: 8 });
    setRow(g, 7, [4, 4, 4, 4, 4, 3, 0, 0]);
    const p = piece(['##'], [1, 1]);
    const aim = g.aimDigits(p);
    assert.equal(aim.share, 17);
    assert.equal(p.digits[0] + p.digits[1], 17);
    assert.ok(p.digits.every((d) => d >= 1 && d <= 9));
  }
  // No open row: numbers are left as dealt.
  const g = new DropGame({ seed: 3, height: 8 });
  assert.equal(g.aimDigits(piece(['##'], [1, 1])), null);
});

test('splitTotal keeps every part within 1 to 9 and the sum exact', () => {
  const rand = mulberry32(9);
  for (let n = 1; n <= 4; n++) {
    for (let total = n; total <= 9 * n; total++) {
      const parts = splitTotal(total, n, rand);
      assert.equal(parts.length, n);
      assert.equal(parts.reduce((a, b) => a + b, 0), total);
      assert.ok(parts.every((d) => d >= 1 && d <= 9));
    }
  }
});

test('turning keeps each number on its own block', () => {
  const p = piece(['#..', '###'], [1, 2, 3, 4]);
  const t = rotated(p);
  assert.equal(t.w, 2);
  assert.equal(t.h, 3);
  assert.deepEqual(t.digits, [1, 2, 3, 4]);
  const four = rotated(rotated(rotated(t)));
  assert.deepEqual(four.cells, p.cells, 'four turns come back to the start');
});

test('turning at a wall nudges the piece back into the well', () => {
  const g = new DropGame({ seed: 5, height: 12 });
  g.cur = piece(['#', '#', '#'], [1, 2, 3], { r: 3, c: 7 });
  assert.ok(g.rotate(), 'an upright three-bar on the right wall can turn');
  assert.equal(g.cur.w, 3);
  assert.equal(g.cur.c, 5, 'it is nudged two columns in');
  assert.deepEqual(g.cur.digits, [1, 2, 3]);
  // As in the mock, nudges go at most two columns, so an upright four-bar
  // against the right wall cannot turn until it is moved one column left.
  g.cur = piece(['#', '#', '#', '#'], [1, 2, 3, 4], { r: 3, c: 7 });
  assert.equal(g.rotate(), false);
  g.cur.c = 6;
  assert.ok(g.rotate());
  assert.equal(g.cur.c, 4);
  g.cur = piece(['#', '#', '#', '#'], [1, 2, 3, 4], { r: 3, c: 0 });
  assert.ok(g.rotate(), 'and on the left wall');
  assert.equal(g.cur.c, 0);
  // Boxed in: a turn that cannot fit anywhere is refused and changes nothing.
  g.val.fill(9);
  g.cur = piece(['#', '#'], [1, 2], { r: 5, c: 3 });
  for (const [dr, dc] of [[0, 0], [1, 0]]) g.val[(5 + dr) * DROP_W + 3 + dc] = 0;
  const before = JSON.stringify(g.cur);
  assert.equal(g.rotate(), false);
  assert.equal(JSON.stringify(g.cur), before);
});

test('steering stops at the walls and at blocks', () => {
  const g = new DropGame({ seed: 5, height: 8 });
  g.cur = piece(['##'], [1, 1], { r: 0, c: 0 });
  assert.equal(g.move(-1), false);
  for (let k = 0; k < 10; k++) g.move(1);
  assert.equal(g.cur.c, DROP_W - 2);
  g.cur = piece(['#'], [1], { r: 7, c: 2 });
  g.val[7 * DROP_W + 3] = 5;
  assert.equal(g.move(1), false, 'a block in the way stops it');
});

test('swap trades the falling piece for the next one, once per piece', () => {
  const g = new DropGame({ seed: 11, height: 12 });
  const a = g.cur.digits.join();
  const b = g.next.digits.join();
  assert.ok(g.swap());
  assert.equal(g.cur.digits.join(), b);
  assert.equal(g.next.digits.join(), a);
  assert.equal(g.swap(), false, 'a second swap on the same piece is refused');
  g.hardDrop();
  assert.equal(g.swapped, false, 'the next piece can swap again');
  assert.ok(g.swap());
});

test('a full row clears, rows above fall, and scoring counts cells, lines and bonus', () => {
  const g = new DropGame({ seed: 4, height: 8 });
  setRow(g, 7, [5, 5, 5, 5, 5, 5, 5, 0]); // 35, needs 5
  setRow(g, 6, [0, 0, 0, 2, 0, 0, 0, 0]);
  g.score = 0;
  g.cur = piece(['#'], [5], { r: 0, c: 7 });
  const res = g.hardDrop();
  assert.deepEqual(res.full, [7]);
  assert.deepEqual(res.totals, [TARGET]);
  assert.deepEqual(res.magicRows, [7]);
  assert.equal(res.gained, 1 + 10 + MAGIC_BONUS);
  assert.equal(g.score, 161);
  assert.equal(g.lines, 1);
  assert.equal(g.magic, 1);
  assert.equal(g.val[7 * DROP_W + 3], 2, 'the row above fell into place');
  assert.equal(res.before.val[7 * DROP_W + 7], 5, 'the well before the clear is kept for the animation');

  // Two rows at once score 10 x 2 x 2 plus each row's bonus.
  const h = new DropGame({ seed: 4, height: 8 });
  setRow(h, 7, [9, 9, 9, 9, 9, 9, 9, 0]); // 63 + 1: no bonus
  setRow(h, 6, [5, 5, 5, 5, 5, 5, 4, 0]); // 34 + 7 = 41: one away
  h.score = 0;
  h.cur = piece(['#', '#'], [7, 1], { r: 0, c: 7 });
  const two = h.hardDrop();
  assert.deepEqual(two.full, [6, 7]);
  assert.equal(two.bonus, 75);
  assert.equal(two.gained, 2 + 40 + 75);
  assert.equal(two.away, 1);
});

test('the near-miss bonus at each distance from 40', () => {
  assert.equal(bonusFor(40), 150);
  assert.equal(bonusFor(39), 75);
  assert.equal(bonusFor(41), 75);
  assert.equal(bonusFor(38), 40);
  assert.equal(bonusFor(42), 40);
  assert.equal(bonusFor(37), 20);
  assert.equal(bonusFor(43), 20);
  assert.equal(bonusFor(36), 0);
  assert.equal(bonusFor(44), 0);
  assert.equal(bonusFor(8), 0);
});

test('the readout says what each row needs', () => {
  const g = new DropGame({ seed: 8, height: 8 });
  setRow(g, 7, [5, 5, 5, 5, 0, 0, 0, 0]); // 20, needs 20 in 4
  setRow(g, 6, [9, 9, 9, 9, 9, 0, 0, 0]); // 45: already past 40
  setRow(g, 5, [1, 1, 1, 1, 1, 1, 0, 0]); // 6, needs 34 in 2: too much
  g.cur = piece(['#'], [1], { r: 0, c: 0 });
  // The falling piece lands on row 4 at column 0, finishing nothing.
  const out = g.readout();
  assert.deepEqual(out[7], { kind: 'need', need: 20, gaps: 4, text: '20 in 4' });
  assert.equal(out[6].kind, 'dead');
  assert.equal(out[5].kind, 'dead');
  assert.equal(out[0].kind, '');

  // A falling piece that would finish a row shows the total it lands on.
  const h = new DropGame({ seed: 8, height: 8 });
  setRow(h, 7, [5, 5, 5, 5, 5, 5, 5, 0]);
  h.cur = piece(['#'], [5], { r: 0, c: 7 });
  assert.deepEqual(h.readout()[7], { kind: 'land', sum: 40, tone: 'hit', text: '= 40' });
  h.cur.digits = [7];
  assert.equal(h.readout()[7].tone, 'near');
  h.cur.digits = [3];
  assert.equal(h.readout()[7].tone, 'near');
  h.cur.digits = [9];
  assert.equal(h.readout()[7].tone, 'miss');
});

test('speed rises every 4 lines and the fall gets quicker, to a floor', () => {
  assert.equal(speedLevel(0), 1);
  assert.equal(speedLevel(3), 1);
  assert.equal(speedLevel(4), 2);
  assert.equal(speedLevel(11), 3);
  assert.equal(dropInterval(1), 880);
  assert.ok(dropInterval(2) < dropInterval(1));
  assert.equal(dropInterval(50), 170);
  const g = new DropGame({ seed: 1, height: 8 });
  g.lines = 8;
  assert.equal(g.level, 3);
  assert.equal(g.interval, 740);
});

test('a piece falls one row per tick, then locks', () => {
  const g = new DropGame({ seed: 2, height: 8 });
  g.cur = piece(['#'], [3], { r: 0, c: 2 });
  for (let r = 1; r <= 7; r++) {
    assert.equal(g.tick(), null);
    assert.equal(g.cur.r, r);
  }
  const res = g.tick();
  assert.ok(res, 'the eighth tick locks it');
  assert.equal(g.val[7 * DROP_W + 2], 3);
  assert.ok(g.cur && g.cur !== res.piece, 'the next piece comes in');
});

test('the game ends when a new piece has no room', () => {
  const g = new DropGame({ seed: 6, height: 8 });
  for (let r = 1; r < 8; r++) setRow(g, r, [1, 1, 1, 1, 0, 0, 1, 1]); // two open columns, so no row fills
  setRow(g, 0, [1, 1, 1, 1, 0, 1, 1, 1]);
  g.cur = piece(['#'], [2], { r: 0, c: 4 });
  g.next = piece(['##'], [1, 1], { r: 0, c: 3 });
  const res = g.hardDrop();
  assert.equal(res.over, true);
  assert.equal(g.over, true);
  assert.equal(g.cur, null);
  assert.equal(g.hardDrop(), null, 'nothing moves after game over');
  assert.equal(g.move(1), false);
  assert.equal(g.rotate(), false);
  assert.equal(g.swap(), false);
});

test('random play always ends, in every well height', () => {
  for (const height of HEIGHTS) {
    for (let seed = 1; seed <= 40; seed++) {
      const g = new DropGame({ seed, height });
      let guard = 0;
      while (!g.over && guard++ < 5000) {
        const k = (seed * 31 + guard * 7) % 5;
        if (k === 0) g.rotate();
        else if (k === 1) g.move(-1 - (guard % 3));
        else if (k === 2) g.move(1 + (guard % 3));
        else if (k === 3) g.swap();
        g.hardDrop();
      }
      assert.equal(g.over, true);
      assert.ok(g.score >= g.pieces, 'every piece scores at least its cells');
    }
  }
  assert.ok(SHAPES.length >= 10);
});
