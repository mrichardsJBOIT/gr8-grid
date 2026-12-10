// UI for Drop mode: the well, row readout, pad, next piece, touch and keys,
// the celebration and the game-over card. All rules live in src/core/drop.js.
import { DropGame, DROP_W, TARGET, HEIGHTS, DAILY_HEIGHT } from '../core/drop.js';
import { randomSeed, seedFromDate } from '../core/rng.js';
import { $, el, fmt, onTap, openCard, closeCard, button, title, row, choice, buzz } from './dom.js';
import { store } from './store.js';
import { sound } from './sound.js';

const playEl = $('play-drop');
const boardEl = $('dboard');
const sumsEl = $('d-sums');
const rnd = (n) => Math.floor(Math.random() * n); // confetti only, never the game

const st = {
  game: null,
  daily: false,
  cells: [],
  sums: [],
  H: 0,
  timer: 0,
  busy: false, // rows are clearing; input waits
  paused: true,
  started: false,
  newBest: false,
  guide: true,
  hooks: { onOver: null, onStart: null },
};

/* ---------- best scores: one per well height, plus today's daily ---------- */

export function savedBest(height = st.H, daily = st.daily) {
  if (daily) {
    const d = store.get('dropDaily', null);
    return d && d.date === seedFromDate() ? d.best : 0;
  }
  const all = store.get('dropBest', {});
  return (all && all[height]) || 0;
}

function recordBest() {
  const g = st.game;
  if (!g || !g.score) return false;
  if (g.score <= savedBest(g.H, st.daily)) return false;
  if (st.daily) store.set('dropDaily', { date: g.seed, best: g.score });
  else store.set('dropBest', { ...store.get('dropBest', {}), [g.H]: g.score });
  return true;
}

export const chosenHeight = () => {
  const h = store.get('dropHeight', 8);
  return HEIGHTS.includes(h) ? h : 8;
};
export const setChosenHeight = (h) => { if (HEIGHTS.includes(h)) store.set('dropHeight', h); };

/* ---------- the well ---------- */

function buildWell(rows) {
  st.H = rows;
  playEl.style.setProperty('--rows', String(rows));
  boardEl.textContent = '';
  sumsEl.textContent = '';
  st.cells = [];
  st.sums = [];
  for (let i = 0; i < DROP_W * rows; i++) {
    const c = el('div', 'cell');
    c.setAttribute('role', 'gridcell');
    st.cells.push(c);
    boardEl.append(c);
  }
  for (let r = 0; r < rows; r++) { const sp = el('span'); st.sums.push(sp); sumsEl.append(sp); }
  boardEl.setAttribute('aria-label', `8 by ${rows} well`);
  measure();
}

export function measure() {
  const w = boardEl.getBoundingClientRect().width;
  if (w > 0) playEl.style.setProperty('--u', w / DROP_W + 'px');
}

// Draw the well. `snap` draws the well as it was just before rows cleared.
function render(snap) {
  const g = st.game;
  const p = snap ? null : g.cur;
  const val = snap ? snap.val : g.val;
  const col = snap ? snap.col : g.col;
  const live = new Map();
  const trail = new Set();
  const touch = new Set();
  if (p) {
    p.cells.forEach(([dr, dc], i) => live.set((p.r + dr) * DROP_W + p.c + dc, p.digits[i]));
    // Landing guide: faint snow down each column the piece will fall through,
    // and a highlight at the foot of the cell where it touches down.
    if (st.guide) {
      const lr = g.landingRow(p);
      for (let c = 0; c < p.w; c++) {
        const low = Math.max(...p.cells.filter((x) => x[1] === c).map((x) => x[0]));
        const cc = p.c + c;
        for (let r = p.r + low + 1; r < lr + low; r++) trail.add(r * DROP_W + cc);
        if (lr > p.r) touch.add((lr + low) * DROP_W + cc);
      }
    }
  }
  for (let i = 0; i < DROP_W * st.H; i++) {
    const cell = st.cells[i];
    if (cell.classList.contains('magic') || cell.classList.contains('clearing')) continue;
    let cls = 'cell';
    let text = '';
    if (val[i]) {
      cls = 'cell f k' + col[i];
      text = String(val[i]);
    } else if (live.has(i)) {
      cls = 'cell f k' + p.colour;
      text = String(live.get(i));
    } else if (touch.has(i)) {
      cls = 'cell touch';
    } else if (trail.has(i)) {
      cls = 'cell trail';
    }
    // Only touch the DOM on a change, so the snow animation is not restarted.
    if (cell.className !== cls) cell.className = cls;
    if (cell.textContent !== text) cell.textContent = text;
  }
  const out = snap ? null : g.readout();
  for (let r = 0; r < st.H; r++) {
    const span = st.sums[r];
    const o = out ? out[r] : { kind: '', text: '' };
    const cls = o.kind === 'land' ? o.tone : o.kind === 'dead' ? 'dead' : '';
    if (span.className !== cls) span.className = cls;
    if (span.textContent !== o.text) span.textContent = o.text;
  }
  renderStats();
  $('b-swap').disabled = !g.active || g.swapped;
}

function renderStats() {
  const g = st.game;
  $('d-score').textContent = fmt(g.score);
  $('d-best').textContent = fmt(Math.max(savedBest(), g.score));
  $('d-target').textContent = String(TARGET);
  $('d-magic').textContent = String(g.magic);
  $('d-speed').textContent = String(g.level);
  $('d-well').textContent = st.daily ? `Daily, ${g.H} rows` : `${g.H} rows`;
  $('df-mode').textContent = st.daily ? 'Drop, daily' : 'Drop';
  $('df-well').textContent = `8 × ${g.H}`;
  $('df-lines').textContent = String(g.lines);
  $('df-speed').textContent = String(g.level);
}

function renderNext() {
  const p = st.game.next;
  const box = $('d-next');
  box.textContent = '';
  if (!p) return;
  const grid = el('div', 'piece');
  grid.style.gridTemplateColumns = `repeat(${p.w}, var(--pu))`;
  grid.style.gridTemplateRows = `repeat(${p.h}, var(--pu))`;
  p.cells.forEach(([r, c], i) => {
    const b = el('i', 'b k' + p.colour, String(p.digits[i]));
    b.style.gridRow = String(r + 1);
    b.style.gridColumn = String(c + 1);
    grid.append(b);
  });
  box.append(grid);
}

function setStatus(text) { $('d-status').textContent = text; }
const playing = () => `Steer, turn and swap. Make a row add up to ${TARGET}.`;

/* ---------- timing ---------- */

const canAct = () => st.started && !st.paused && !st.busy && st.game && st.game.active;

function stop() { clearTimeout(st.timer); st.timer = 0; }
function start() {
  stop();
  if (!canAct()) return;
  st.timer = setTimeout(() => { if (canAct()) after(st.game.tick()); start(); }, st.game.interval);
}

// After any step: draw, and handle a lock (clears, celebration, game over).
function after(res) {
  if (!res) { render(); return; }
  if (!res.full.length) {
    sound.lock();
    renderNext();
    render();
    if (res.over) finish();
    return;
  }
  const { full, totals, magicRows, gained, bonus, away } = res;
  setStatus(magicRows.length
    ? `Magic line: ${TARGET} exactly. +${gained}`
    : `${full.length === 1 ? 'Line' : full.length + ' lines'} cleared on ${totals.join(', ')}, ${away} away. +${gained}${bonus ? ' with a near bonus' : ''}`);
  if (magicRows.length) {
    sound.magic();
    buzz([12, 40, 18, 40, 24]);
    cheer(magicRows[0], magicRows.length > 1 ? `${magicRows.length} magic lines` : `Magic line · ${TARGET}`, gained, true);
  } else if (bonus) {
    sound.near();
    buzz([12, 40, 18]);
    cheer(full[0], `So close · ${away} away`, gained, false);
  } else {
    sound.line();
    buzz(12);
  }
  // Show the well as it was, with the full rows clearing, then the result.
  st.busy = true;
  stop();
  render(res.before);
  for (const r of full) for (let c = 0; c < DROP_W; c++) st.cells[r * DROP_W + c].classList.add(magicRows.includes(r) ? 'magic' : 'clearing');
  const g = st.game;
  setTimeout(() => {
    if (st.game !== g) return;
    for (const c of st.cells) c.classList.remove('magic', 'clearing');
    st.busy = false;
    renderNext();
    render();
    if (res.over) finish();
    else start();
  }, magicRows.length ? 760 : 430);
}

// Celebrate a cleared row: a banner over the well and, for a magic line, confetti.
function cheer(rowIndex, text, points, big) {
  const board = boardEl.parentElement;
  const y = ((rowIndex + 0.5) / st.H) * 100;
  const banner = el('div', 'cheer' + (big ? ' big' : ''));
  banner.style.top = Math.min(82, Math.max(18, y)) + '%';
  banner.append(el('strong', '', text), el('span', '', '+' + points));
  board.append(banner);
  setTimeout(() => banner.remove(), big ? 1700 : 1100);
  if (!big) return;
  board.classList.remove('flash');
  void board.offsetWidth;
  board.classList.add('flash');
  for (let i = 0; i < 34; i++) {
    const bit = el('i', 'bit k' + (1 + rnd(7)));
    bit.style.left = 4 + rnd(92) + '%';
    bit.style.top = y + '%';
    bit.style.setProperty('--dx', rnd(140) - 70 + 'px');
    bit.style.setProperty('--dy', -(40 + rnd(150)) + 'px');
    bit.style.setProperty('--rot', rnd(720) - 360 + 'deg');
    bit.style.animationDelay = rnd(120) + 'ms';
    board.append(bit);
    setTimeout(() => bit.remove(), 1500);
  }
  const magic = $('d-magic');
  magic.classList.remove('bump');
  void magic.offsetWidth;
  magic.classList.add('bump');
}

/* ---------- actions ---------- */

function act(fn) {
  if (!canAct()) return;
  if (fn()) render();
}
const moveBy = (dc) => act(() => st.game.move(dc));
const turn = () => act(() => st.game.rotate());
const swap = () => act(() => { const ok = st.game.swap(); if (ok) { sound.swap(); renderNext(); } return ok; });
function stepDown() {
  if (!canAct()) return;
  after(st.game.tick());
  start();
}
function drop() {
  if (!canAct()) return;
  after(st.game.hardDrop());
  start();
}

export function setGuide(on) {
  st.guide = !!on;
  store.set('dropGuide', st.guide);
  if (st.game) render();
}
export const guideOn = () => st.guide;
function toggleGuide() {
  setGuide(!st.guide);
  setStatus(st.guide ? 'Landing guide on.' : 'Landing guide off. G turns it back on.');
}

export function pause() {
  if (!st.started || st.game.over || st.paused) return;
  st.paused = true;
  stop();
  $('btn-pause').textContent = 'Resume';
  setStatus('Paused. Press Resume to carry on.');
}
export function resume() {
  if (!st.started || st.game.over || !st.paused) return;
  st.paused = false;
  $('btn-pause').textContent = 'Pause';
  setStatus(playing());
  start();
}
export const isPlaying = () => st.started && !!st.game && !st.game.over;
export const isPaused = () => st.paused;

function finish() {
  stop();
  st.newBest = recordBest();
  st.paused = true;
  sound.over();
  setStatus('The well is full.');
  $('btn-pause').textContent = 'Play';
  renderStats();
  const g = st.game;
  // Show the card only if the player is still in this Drop game.
  setTimeout(() => { if (st.game === g && st.started && st.hooks.onOver) st.hooks.onOver(); }, 700);
}

// Start a Drop game. A daily game always uses the 12-row well.
export function begin({ daily = false, height } = {}) {
  stop();
  st.daily = !!daily;
  const h = st.daily ? DAILY_HEIGHT : height || chosenHeight();
  if (!st.daily) setChosenHeight(h);
  if (h !== st.H) buildWell(h);
  for (const c of st.cells) c.classList.remove('magic', 'clearing');
  boardEl.parentElement.querySelectorAll('.cheer, .bit').forEach((n) => n.remove());
  st.game = new DropGame({ seed: st.daily ? seedFromDate() : randomSeed(), height: h });
  st.busy = false;
  st.newBest = false;
  st.started = true;
  st.paused = false;
  $('btn-pause').textContent = 'Pause';
  setStatus(playing());
  measure();
  renderNext();
  render();
  start();
}

// Leave Drop mode: the game in progress ends, and its score still counts
// towards the best if it is higher.
export function abandon() {
  stop();
  if (isPlaying()) recordBest();
  st.started = false;
  st.paused = true;
}

/* ---------- cards ---------- */

export function heightPicker(chosen, onChange) {
  return choice(HEIGHTS.map((h) => ({ value: h, label: `${h} rows` })), chosen, onChange);
}

export function showGameOver(playAgain) {
  const g = st.game;
  const score = el('p', 'bigscore', fmt(g.score));
  if (st.newBest) score.append(el('span', 'badge', 'New best'));
  const rows = el('div', 'rows');
  rows.append(
    row('Well', st.daily ? `8 wide, ${g.H} rows, daily` : `8 wide, ${g.H} rows`),
    row('Lines cleared', String(g.lines)),
    row('Magic lines', String(g.magic)),
    row('Speed reached', String(g.level)),
    row(st.daily ? 'Best today' : `Best, ${g.H} rows`, fmt(savedBest())),
  );
  let height = st.daily ? chosenHeight() : g.H;
  const nodes = [title('The well is full'), score, rows];
  if (!st.daily) {
    nodes.push(el('h3', '', 'Well height'), heightPicker(height, (h) => { height = h; setChosenHeight(h); }));
  }
  const actions = el('div', 'actions');
  actions.append(
    button('Play again', 'primary big', () => { closeCard(true); playAgain({ daily: st.daily, height }); }),
    button(st.daily ? 'Play Drop' : 'Play today’s daily', 'big', () => { closeCard(true); playAgain({ daily: !st.daily, height }); }),
    button('View well', 'big', () => closeCard()),
  );
  nodes.push(actions);
  openCard(nodes, true);
}

export function info() {
  const g = st.game;
  return [
    row('Mode', st.daily ? 'Drop, daily' : 'Drop'),
    row('Well', `8 × ${g.H}`),
    row('Lines cleared', String(g.lines)),
    row('Magic lines', String(g.magic)),
    row(st.daily ? 'Best today' : `Best, ${g.H} rows`, fmt(Math.max(savedBest(), g.score))),
  ];
}

/* ---------- input ---------- */

// Keys while a Drop game is on screen. Returns true when the key was used.
export function key(ev) {
  const k = ev.key;
  if (k === 'p' || k === 'P') { if (st.paused) resume(); else pause(); }
  else if (k === 'g' || k === 'G') toggleGuide();
  else if (k === 'ArrowLeft') moveBy(-1);
  else if (k === 'ArrowRight') moveBy(1);
  else if (k === 'ArrowDown') stepDown();
  else if (k === 'ArrowUp' || k === 'r' || k === 'R') turn();
  else if (k === 's' || k === 'S') swap();
  else if (k === ' ') drop();
  else return false;
  ev.preventDefault();
  return true;
}

function padButton(id, fn) {
  const b = $(id);
  onTap(b, () => {
    sound.unlock();
    fn();
    if (document.activeElement === b) b.blur();
  });
}
padButton('b-left', () => moveBy(-1));
padButton('b-right', () => moveBy(1));
padButton('b-turn', turn);
padButton('b-swap', swap);
padButton('b-drop', drop);

// Touch on the well: drag sideways to steer, flick down to drop, tap to turn.
let drag = null;
boardEl.addEventListener('pointerdown', (ev) => {
  if (ev.button > 0) return;
  sound.unlock();
  drag = { x: ev.clientX, y: ev.clientY, id: ev.pointerId, acted: false, dropped: false };
});
window.addEventListener('pointermove', (ev) => {
  if (!drag || ev.pointerId !== drag.id || drag.dropped) return;
  const u = boardEl.getBoundingClientRect().width / DROP_W;
  const dx = ev.clientX - drag.x;
  if (Math.abs(dx) >= u * 0.8) {
    moveBy(dx > 0 ? 1 : -1);
    drag.x = ev.clientX;
    drag.y = ev.clientY;
    drag.acted = true;
    return;
  }
  if (ev.clientY - drag.y > u * 1.8) { drag.dropped = true; drag.acted = true; drop(); }
});
window.addEventListener('pointerup', (ev) => {
  if (drag && ev.pointerId === drag.id && !drag.acted && boardEl.contains(ev.target)) turn();
  drag = null;
});
window.addEventListener('pointercancel', () => { drag = null; });

// A phone locked or the tab hidden pauses the game.
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

export function init(hooks) {
  st.hooks = { ...st.hooks, ...hooks };
  st.guide = store.get('dropGuide', true) !== false;
  buildWell(chosenHeight());
  st.game = new DropGame({ seed: 1, height: st.H });
  st.game.cur = null; // nothing falls until a game starts
  st.game.next = null;
  renderNext();
  render();
  if (window.ResizeObserver) new ResizeObserver(measure).observe(boardEl);
  window.addEventListener('resize', measure);
}

// Test hook.
export const state = () => st;
