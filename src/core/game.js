// Game state: board, tray, scoring, game over, and the ghost rival.
// The loop is synchronous and never waits on anything outside this file.
import { N, emptyRows, canPlace, step, anyFit } from './board.js';
import { dealSet, piecesOf } from './generator.js';
import { bestPlan, evaluate } from './solver.js';

export const CLEAR_BONUS = 150;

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
      this.ghost.shown = this.ghost.score;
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
    let dealt = false;
    if (this.tray.every((p) => !p)) {
      this._deal();
      dealt = true;
    }
    this.over = !this.tray.some((p) => p && anyFit(this.me.rows, p));
    if (this.over && this.ghost) this.ghost.shown = this.ghost.score;
    return { ok: true, piece, r, c, before, dealt, over: this.over, ...res };
  }

  // Best next move for the offered pieces: { i, r, c } or null.
  hint() {
    if (this.over) return null;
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
