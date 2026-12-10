// Drop mode rules. Numbered blocks fall down a well 8 wide and 8, 12 or 16
// rows tall. The player steers, turns and swaps them; a full row clears;
// a row whose numbers add up to exactly the target is a magic line, and a
// row that ends close to it still earns part of the bonus. Numbers on new
// pieces are dealt to suit the open rows. Nothing here touches the DOM or
// keeps time: the page calls tick() on its own timer.
import { mulberry32 } from './rng.js';

export const DROP_W = 8;
export const TARGET = 40;
export const MAGIC_BONUS = 150;
// Bonus for a cleared row by how far its total is from the target.
export const NEAR_BONUS = [MAGIC_BONUS, 75, 40, 20];
export const HEIGHTS = [8, 12, 16];
export const DAILY_HEIGHT = 12;
export const LINES_PER_SPEED = 4;

export const bonusFor = (sum) => NEAR_BONUS[Math.abs(sum - TARGET)] || 0;
export const speedLevel = (lines) => 1 + Math.floor(lines / LINES_PER_SPEED);
// Milliseconds between steps down at a given speed level.
export const dropInterval = (level) => Math.max(170, 880 - (level - 1) * 70);

// One entry per shape; turning gives the other orientations. k is the colour.
export const SHAPES = [
  { k: 1, rows: ['#'] },
  { k: 1, rows: ['##'] },
  { k: 1, rows: ['###'] },
  { k: 1, rows: ['####'] },
  { k: 2, rows: ['##', '##'] },
  { k: 3, rows: ['#.', '##'] },
  { k: 5, rows: ['#..', '###'] },
  { k: 5, rows: ['..#', '###'] },
  { k: 6, rows: ['.#.', '###'] },
  { k: 7, rows: ['.##', '##.'] },
  { k: 7, rows: ['##.', '.##'] },
];

const dims = (cs) => ({ h: 1 + Math.max(...cs.map((x) => x[0])), w: 1 + Math.max(...cs.map((x) => x[1])) });

export function shapeCells(shape) {
  const cs = [];
  shape.rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '#') cs.push([r, c]); }));
  return cs;
}

// Quarter turn clockwise. Each number stays on its own block.
export function rotated(p) {
  const cs = p.cells.map(([r, c]) => [c, p.h - 1 - r]);
  return { ...p, cells: cs, ...dims(cs) };
}

// Split `total` into n numbers from 1 to 9, as evenly as it will go, then
// shuffled by moving single units between them.
export function splitTotal(total, n, rand) {
  const base = Math.floor(total / n);
  const out = Array(n).fill(base);
  for (let i = 0; i < total - base * n; i++) out[i]++;
  for (let i = 0; i < n * 2; i++) {
    const a = Math.floor(rand() * n);
    const b = Math.floor(rand() * n);
    if (a !== b && out[a] < 9 && out[b] > 1) { out[a]++; out[b]--; }
  }
  return out;
}

// Where the falling piece tries to go after a turn that does not fit as is.
const TURN_KICKS = [[0, 0], [0, -1], [0, 1], [0, -2], [0, 2], [-1, 0], [-1, -1], [-1, 1]];

export class DropGame {
  constructor({ seed = 1, height = 8 } = {}) {
    if (!HEIGHTS.includes(height)) throw new Error('Well height must be 8, 12 or 16');
    this.seed = seed >>> 0;
    this.rand = mulberry32(this.seed);
    this.W = DROP_W;
    this.H = height;
    this.val = new Int8Array(DROP_W * height); // number on each cell, 0 is empty
    this.col = new Int8Array(DROP_W * height); // colour on each cell
    this.cur = null;
    this.next = null;
    this.swapped = false;
    this.score = 0;
    this.lines = 0;
    this.magic = 0;
    this.pieces = 0;
    this.over = false;
    this.next = this.newPiece();
    this.spawn();
  }

  get level() { return speedLevel(this.lines); }
  get interval() { return dropInterval(this.level); }

  rnd(n) { return Math.floor(this.rand() * n); }

  newPiece() {
    const shape = SHAPES[this.rnd(SHAPES.length)];
    const cs = shapeCells(shape);
    const p = { cells: cs, digits: cs.map(() => 1 + this.rnd(9)), colour: shape.k, r: 0, c: 0, ...dims(cs) };
    p.c = Math.floor((DROP_W - p.w) / 2);
    this.aimDigits(p);
    return p;
  }

  // Rows that can still finish on the target, fewest gaps first.
  openRows() {
    const open = [];
    for (let r = this.H - 1; r >= 0; r--) {
      const info = this.rowInfo(r);
      const gaps = DROP_W - info.filled;
      const need = TARGET - info.sum;
      if (info.filled > 0 && gaps > 0 && need >= gaps && need <= 9 * gaps) open.push({ r, gaps, need });
    }
    return open.sort((a, b) => a.gaps - b.gaps);
  }

  // Deal numbers on purpose. Find an open row that can still finish on the
  // target and give this piece numbers that keep it on course: the exact
  // amount if the piece can fill the row's gaps, a fair share otherwise.
  // The piece after the falling one aims at the second-best row, because
  // the falling piece will usually deal with the best one first.
  aimDigits(p) {
    const open = this.openRows();
    if (!open.length) return null;
    const row = (this.cur && open[1]) || open[0];
    // The cells of the piece's longest row are the ones that will sit side by side.
    const counts = {};
    p.cells.forEach(([r]) => { counts[r] = (counts[r] || 0) + 1; });
    const longest = Number(Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0]);
    const idx = p.cells.map((x, i) => (x[0] === longest ? i : -1)).filter((i) => i >= 0);
    const m = Math.min(idx.length, row.gaps);
    let share = row.need;
    if (m < row.gaps) {
      const rest = row.gaps - m;
      share = Math.round((row.need * m) / row.gaps);
      share = Math.max(share, m, row.need - 9 * rest);
      share = Math.min(share, 9 * m, row.need - rest);
    }
    splitTotal(share, m, this.rand).forEach((d, i) => { p.digits[idx[i]] = d; });
    return { row: row.r, cells: idx.slice(0, m), share };
  }

  fits(p, r, c) {
    for (const [dr, dc] of p.cells) {
      const rr = r + dr;
      const cc = c + dc;
      if (cc < 0 || cc >= DROP_W || rr >= this.H || rr < 0) return false;
      if (this.val[rr * DROP_W + cc]) return false;
    }
    return true;
  }

  landingRow(p = this.cur) {
    let r = p.r;
    while (this.fits(p, r + 1, p.c)) r++;
    return r;
  }

  // Sum and filled count of row r, optionally with extra cells (index to number).
  rowInfo(r, extra) {
    let sum = 0;
    let filled = 0;
    for (let c = 0; c < DROP_W; c++) {
      const v = this.val[r * DROP_W + c] || (extra && extra.get(r * DROP_W + c)) || 0;
      if (v) { sum += v; filled++; }
    }
    return { sum, filled, full: filled === DROP_W };
  }

  // Cells the falling piece would cover where it lands: index to number.
  landing() {
    const land = new Map();
    const p = this.cur;
    if (!p) return land;
    const lr = this.landingRow(p);
    p.cells.forEach(([dr, dc], i) => land.set((lr + dr) * DROP_W + p.c + dc, p.digits[i]));
    return land;
  }

  // What to show beside each row. kind is one of:
  //   'land' the falling piece would finish the row; sum is the total it lands on,
  //          and tone says hit (exactly the target), near (bonus) or miss.
  //   'need' the row still needs `need` across `gaps` empty cells.
  //   'dead' the row can no longer reach the target.
  //   ''     an empty or full row: nothing to show.
  readout() {
    const land = this.landing();
    const out = [];
    for (let r = 0; r < this.H; r++) {
      const now = this.rowInfo(r);
      const then = this.rowInfo(r, land);
      const gaps = DROP_W - now.filled;
      const need = TARGET - now.sum;
      if (then.full && !now.full) {
        const tone = then.sum === TARGET ? 'hit' : bonusFor(then.sum) ? 'near' : 'miss';
        out.push({ kind: 'land', sum: then.sum, tone, text: '= ' + then.sum });
      } else if (now.filled && gaps) {
        const reachable = need >= gaps && need <= 9 * gaps;
        out.push(reachable ? { kind: 'need', need, gaps, text: `${need} in ${gaps}` } : { kind: 'dead', text: '—' });
      } else {
        out.push({ kind: '', text: '' });
      }
    }
    return out;
  }

  // Bring in the next piece. If it has no room, the game is over.
  spawn() {
    this.cur = this.next;
    this.next = this.newPiece();
    this.swapped = false;
    if (!this.fits(this.cur, this.cur.r, this.cur.c)) {
      this.over = true;
      this.cur = null;
    }
  }

  get active() { return !!this.cur && !this.over; }

  move(dc) {
    if (!this.active || !this.fits(this.cur, this.cur.r, this.cur.c + dc)) return false;
    this.cur.c += dc;
    return true;
  }

  // Turn the piece, nudging it sideways or up a row if it would not fit.
  rotate() {
    if (!this.active) return false;
    const t = rotated(this.cur);
    for (const [dr, dc] of TURN_KICKS) {
      if (this.fits(t, this.cur.r + dr, this.cur.c + dc)) {
        t.r = this.cur.r + dr;
        t.c = this.cur.c + dc;
        this.cur = t;
        return true;
      }
    }
    return false;
  }

  // Swap the falling piece with the next one. Once per piece.
  swap() {
    if (!this.active || this.swapped) return false;
    const incoming = { ...this.next };
    const c = Math.max(0, Math.min(DROP_W - incoming.w, this.cur.c));
    let placed = null;
    for (const [r, cc] of [[this.cur.r, c], [this.cur.r - 1, c], [0, c], [0, Math.floor((DROP_W - incoming.w) / 2)]]) {
      if (r >= 0 && this.fits(incoming, r, cc)) { placed = { r, c: cc }; break; }
    }
    if (!placed) return false;
    const outgoing = { ...this.cur, r: 0 };
    outgoing.c = Math.floor((DROP_W - outgoing.w) / 2);
    this.cur = { ...incoming, ...placed };
    this.next = outgoing;
    this.swapped = true;
    return true;
  }

  // One step down, from the timer or the player. Locks the piece when it
  // cannot fall further. Returns null while it is still falling, or the
  // result of the lock.
  tick() {
    if (!this.active) return null;
    if (this.fits(this.cur, this.cur.r + 1, this.cur.c)) {
      this.cur.r++;
      return null;
    }
    return this.lock();
  }

  // Drop the piece straight to where it lands and lock it.
  hardDrop() {
    if (!this.active) return null;
    this.cur.r = this.landingRow(this.cur);
    return this.lock();
  }

  // Fix the piece in place, clear full rows, score, and bring in the next
  // piece. `before` is the well just before the rows cleared, for animation.
  lock() {
    const p = this.cur;
    p.cells.forEach(([dr, dc], i) => {
      const idx = (p.r + dr) * DROP_W + p.c + dc;
      this.val[idx] = p.digits[i];
      this.col[idx] = p.colour;
    });
    this.pieces++;
    this.cur = null;
    let gained = p.cells.length;
    const full = [];
    for (let r = 0; r < this.H; r++) if (this.rowInfo(r).full) full.push(r);
    const totals = full.map((r) => this.rowInfo(r).sum);
    const magicRows = full.filter((r, i) => totals[i] === TARGET);
    const bonus = totals.reduce((a, t) => a + bonusFor(t), 0);
    const before = { val: this.val.slice(), col: this.col.slice() };
    if (full.length) {
      gained += 10 * full.length * full.length + bonus;
      this.lines += full.length;
      this.magic += magicRows.length;
      this.collapse(full);
    }
    this.score += gained;
    const away = full.length ? Math.min(...totals.map((t) => Math.abs(t - TARGET))) : null;
    this.spawn();
    return { piece: p, full, totals, magicRows, bonus, gained, away, before, over: this.over };
  }

  collapse(full) {
    for (const r of full) {
      for (let rr = r; rr > 0; rr--) {
        for (let c = 0; c < DROP_W; c++) {
          this.val[rr * DROP_W + c] = this.val[(rr - 1) * DROP_W + c];
          this.col[rr * DROP_W + c] = this.col[(rr - 1) * DROP_W + c];
        }
      }
      for (let c = 0; c < DROP_W; c++) { this.val[c] = 0; this.col[c] = 0; }
    }
  }
}
