// Game state: board, tray, scoring, game over, and the ghost rival.
// The loop is synchronous and never waits on anything outside this file.
import { N, emptyRows, canPlace, step, anyFit } from './board.js';
import { dealSet, dealSwap, piecesOf } from './generator.js';
import { byId } from './pieces.js';
import { bestPlan, evaluate } from './solver.js';

export const CLEAR_BONUS = 150;
// Swaps work like lives: trade an offered piece for a new one. Clearing
// three or more lines with one piece earns a swap back, up to the maximum.
export const MAX_SWAPS = 3;
export const SWAP_BACK_LINES = 3;

export function newTrack() {
  return { rows: emptyRows(), score: 0, streak: 0, sinceClear: 0, lines: 0, bestStreak: 0, bestClear: 0 };
}

// Scoring: 1 point per cell placed. Clearing n lines at once scores
// 10 * n * n * streak, where streak counts clears in a row and resets
// after three placements without a clear. Emptying the board adds 150.
export function applyMove(track, piece, r, c) {
  const res = step(track.rows, piece, r, c);
  let gained = piece.size;
  if (res.lines) {
    track.streak++;
    track.sinceClear = 0;
    gained += 10 * res.lines * res.lines * track.streak;
    if (res.rows.every((x) => x === 0)) gained += CLEAR_BONUS;
    track.lines += res.lines;
    track.bestStreak = Math.max(track.bestStreak, track.streak);
    track.bestClear = Math.max(track.bestClear, res.lines);
  } else {
    track.sinceClear++;
    if (track.sinceClear >= 3) track.streak = 0;
  }
  track.rows = res.rows;
  track.score += gained;
  return { ...res, gained, streak: track.streak };
}

export class Game {
  constructor({ seed, ghost = true, dealer = dealSet } = {}) {
    this.seed = seed >>> 0;
    this.dealer = dealer;
    this.me = newTrack();
    this.cells = new Int8Array(N * N); // colour per cell, 0 is empty
    this.tray = [null, null, null];
    this.round = 0;
    this.placed = 0;
    this.over = false;
    this.stuck = false; // no offered piece fits, but a swap can still save the game
    this.swaps = MAX_SWAPS;
    this.swapsUsed = 0;
    this.log = [];
    this.ghost = ghost ? { ...newTrack(), skipped: 0, shown: 0 } : null;
    this._deal();
  }

  _deal() {
    this.round++;
    const { ids, relief } = this.dealer(this.me.rows, this.seed, this.round);
    this.tray = piecesOf(ids);
    this.lastDeal = { ids, relief };
    if (this.ghost) {
      this._ghostShow();
      this._ghostPlay(this.tray);
    }
  }

  // The ghost plays the same set on its own hidden board. Sets are only
  // guaranteed to fit the player's board, so the ghost skips what it cannot place.
  _ghostPlay(pieces) {
    const g = this.ghost;
    const plan = bestPlan(g.rows, pieces);
    for (const m of plan.moves) applyMove(g, pieces[m.k], m.r, m.c);
    g.skipped += pieces.length - plan.moves.length;
  }

  // The game ends only when nothing fits and no swap is left.
  _refresh() {
    this.stuck = !this.tray.some((p) => p && anyFit(this.me.rows, p));
    this.over = this.stuck && this.swaps === 0;
    if (this.over && this.ghost) this._ghostShow();
  }

  // What the player may see of the ghost: its score, board and skips as they
  // stood before it played the current set. At game over it catches up.
  _ghostShow() {
    const g = this.ghost;
    g.shown = g.score;
    g.shownRows = g.rows.slice();
    g.shownSkipped = g.skipped;
  }

  // Trade tray piece i for a new one. Costs one swap.
  swap(i) {
    if (this.over || !this.tray[i] || this.swaps <= 0) return { ok: false };
    const old = this.tray[i];
    const others = this.tray.filter((p, j) => p && j !== i);
    const id = dealSwap(this.me.rows, this.seed, this.round, this.swapsUsed, others, old.id);
    this.tray[i] = byId[id];
    this.swaps--;
    this.swapsUsed++;
    this._refresh();
    return { ok: true, i, old, piece: this.tray[i], swaps: this.swaps, over: this.over };
  }

  canPlace(i, r, c) {
    const p = this.tray[i];
    return !this.over && !!p && canPlace(this.me.rows, p, r, c);
  }

  place(i, r, c) {
    if (!this.canPlace(i, r, c)) return { ok: false };
    const piece = this.tray[i];
    const res = applyMove(this.me, piece, r, c);
    for (const [dr, dc] of piece.cells) this.cells[(r + dr) * N + c + dc] = piece.colour;
    const before = this.cells.slice();
    for (const row of res.fullRows) for (let x = 0; x < N; x++) this.cells[row * N + x] = 0;
    for (const col of res.fullCols) for (let y = 0; y < N; y++) this.cells[y * N + col] = 0;
    this.placed++;
    this.log.push({ round: this.round, id: piece.id, r, c, lines: res.lines, gained: res.gained, health: evaluate(this.me.rows) });
    this.tray[i] = null;
    let earnedSwap = false;
    if (res.lines >= SWAP_BACK_LINES && this.swaps < MAX_SWAPS) {
      this.swaps++;
      earnedSwap = true;
    }
    let dealt = false;
    if (this.tray.every((p) => !p)) {
      this._deal();
      dealt = true;
    }
    this._refresh();
    return { ok: true, piece, r, c, before, dealt, earnedSwap, stuck: this.stuck, over: this.over, ...res };
  }

  // Best next move for the offered pieces: { i, r, c } or null.
  hint() {
    if (this.over || this.stuck) return null;
    const idx = [];
    const pieces = [];
    this.tray.forEach((p, i) => { if (p) { idx.push(i); pieces.push(p); } });
    const plan = bestPlan(this.me.rows, pieces);
    if (!plan.moves.length) return null;
    const m = plan.moves[0];
    return { i: idx[m.k], r: m.r, c: m.c };
  }

  // The placement after which board health fell the most.
  turningPoint() {
    let worst = null;
    for (let i = 1; i < this.log.length; i++) {
      const drop = this.log[i - 1].health - this.log[i].health;
      if (!worst || drop > worst.drop) worst = { drop, move: i + 1, ...this.log[i] };
    }
    return worst && worst.drop > 0 ? worst : null;
  }
}
