// UI for Classic mode: rendering, touch and mouse drag, keyboard play,
// start / game-over / how-it-works cards. All game rules live in src/core.
import { Game, MAX_SWAPS } from '../core/game.js';
import { N, canPlace, step, anyFit } from '../core/board.js';
import { randomSeed, seedFromDate } from '../core/rng.js';
import { store } from './store.js';
import { sound } from './sound.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const fmt = (n) => Number(n).toLocaleString('en-AU');
const COLS = 'ABCDEFGH';
const cellName = (r, c) => COLS[c] + (r + 1);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const boardEl = $('board');
const trayEl = $('tray');
const floatEl = $('float');
const overlayEl = $('overlay');
const cardEl = $('card');
const cells = [];

const ui = {
  game: null,
  daily: false,
  sel: -1, // selected tray index for tap and keyboard play
  cur: { r: 0, c: 0 }, // top-left anchor of the selected piece
  shown: false, // is a preview for the selection on the board
  kbd: false,
  drag: null,
  hint: null,
  timer: 0,
  newBest: false,
};

/* ---------- taps ---------- */

// Run `fn` when `node` is tapped or clicked. It acts on pointer release,
// because some touch browsers do not always send a click for a quick tap,
// most often straight after a drag. Any click that follows a handled tap
// is ignored everywhere, so it cannot land on whatever is now underneath.
let lastTap = 0;
function onTap(node, fn) {
  let down = null;
  node.addEventListener('pointerdown', (ev) => {
    down = ev.button > 0 ? null : { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
  });
  node.addEventListener('pointerup', (ev) => {
    const d = down;
    down = null;
    if (!d || d.id !== ev.pointerId || Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 12) return;
    lastTap = Date.now();
    fn(ev);
  });
  node.addEventListener('pointercancel', () => { down = null; });
  node.addEventListener('click', (ev) => {
    if (Date.now() - lastTap < 700) return;
    fn(ev);
  });
}
// Stop the click a touch would otherwise send after a handled tap, so it
// cannot follow a link that has just been uncovered.
window.addEventListener('touchend', (ev) => {
  if (Date.now() - lastTap < 80 && ev.cancelable) ev.preventDefault();
}, { passive: false });
window.addEventListener('click', (ev) => {
  if (Date.now() - lastTap < 700 && ev.target.closest && ev.target.closest('a')) ev.preventDefault();
}, true);

/* ---------- board ---------- */

function buildBoard() {
  for (let i = 0; i < N; i++) {
    $('cols').append(el('span', '', COLS[i]));
    $('rowsl').append(el('span', '', String(i + 1)));
  }
  for (let i = 0; i < N * N; i++) {
    const c = el('div', 'cell');
    c.setAttribute('role', 'gridcell');
    cells.push(c);
    boardEl.append(c);
  }
}

function paint(snapshot, clearing) {
  const src = snapshot || ui.game.cells;
  for (let i = 0; i < N * N; i++) {
    const v = src[i];
    cells[i].className = 'cell' + (v ? ' f k' + v : '') + (clearing && clearing.has(i) ? ' clearing' : '');
    cells[i].style.removeProperty('--pv');
  }
}

function clearMarks() {
  for (const c of cells) {
    c.classList.remove('pv', 'bad', 'wc', 'hint');
    c.style.removeProperty('--pv');
  }
  ui.shown = false;
}

// Draw a piece outline at (r, c). Returns true when the placement is legal.
function showPreview(piece, r, c, kind = 'pv') {
  clearMarks();
  const rows = ui.game.me.rows;
  const ok = canPlace(rows, piece, r, c);
  for (const [dr, dc] of piece.cells) {
    const rr = r + dr;
    const cc = c + dc;
    if (rr < 0 || cc < 0 || rr >= N || cc >= N) continue;
    const cell = cells[rr * N + cc];
    cell.classList.add(ok ? kind : 'bad');
    cell.style.setProperty('--pv', `var(--k${piece.colour})`);
  }
  if (ok) {
    const res = step(rows, piece, r, c);
    for (const row of res.fullRows) for (let x = 0; x < N; x++) cells[row * N + x].classList.add('wc');
    for (const col of res.fullCols) for (let y = 0; y < N; y++) cells[y * N + col].classList.add('wc');
  }
  ui.shown = true;
  return ok;
}

function measure() {
  const w = boardEl.getBoundingClientRect().width;
  if (w > 0) $('play').style.setProperty('--u', w / N + 'px');
}

/* ---------- tray ---------- */

function pieceEl(piece, cls) {
  const g = el('div', 'piece ' + cls);
  g.style.gridTemplateColumns = `repeat(${piece.w}, var(--pu))`;
  g.style.gridTemplateRows = `repeat(${piece.h}, var(--pu))`;
  for (let r = 0; r < piece.h; r++) {
    for (let c = 0; c < piece.w; c++) {
      const filled = (piece.masks[r] >> c) & 1;
      g.append(el('i', filled ? 'b k' + piece.colour : ''));
    }
  }
  return g;
}

function renderTray() {
  const g = ui.game;
  trayEl.textContent = '';
  trayEl.classList.toggle('stuck', g.stuck && !g.over);
  g.tray.forEach((p, i) => {
    const wrap = el('div', 'slotwrap');
    const b = el('button', 'slot');
    b.type = 'button';
    b.tabIndex = -1;
    b.dataset.i = i;
    if (!p) {
      b.disabled = true;
      b.classList.add('empty');
      b.setAttribute('aria-label', `Piece ${i + 1}: placed`);
    } else {
      b.setAttribute('aria-label', `Piece ${i + 1}: ${p.family}, ${p.size} cells. Press ${i + 1} to pick it.`);
      if (!anyFit(g.me.rows, p)) b.classList.add('nofit');
      if (i === ui.sel) b.classList.add('sel');
      if (ui.hint && ui.hint.i === i) b.classList.add('hinted');
      b.append(pieceEl(p, 'mini'), el('span', 'key', String(i + 1)));
    }
    const sw = el('button', 'swapbtn', '⇄');
    sw.type = 'button';
    sw.tabIndex = -1;
    sw.dataset.swap = i;
    sw.disabled = !p || g.swaps <= 0 || g.over;
    sw.title = 'Swap this piece for a new one';
    sw.setAttribute('aria-label', `Swap piece ${i + 1} for a new one. ${g.swaps} ${g.swaps === 1 ? 'swap' : 'swaps'} left.`);
    wrap.append(b, sw);
    trayEl.append(wrap);
  });
}

function bestKey() {
  return ui.daily ? 'daily' : 'best';
}

function savedBest() {
  if (!ui.daily) return store.get('best', 0);
  const d = store.get('daily', null);
  return d && d.date === ui.game.seed ? d.best : 0;
}

function renderStats(bump) {
  const g = ui.game;
  const score = $('s-score');
  score.textContent = fmt(g.me.score);
  if (bump) {
    score.classList.remove('bump');
    void score.offsetWidth;
    score.classList.add('bump');
  }
  $('s-best').textContent = fmt(Math.max(savedBest(), g.me.score));
  $('s-ghost').textContent = fmt(g.ghost.shown);
  const chip = $('s-streak');
  chip.hidden = g.me.streak < 2;
  chip.textContent = 'Streak ×' + g.me.streak;
  // Swaps show as three dots, like lives.
  const lives = $('lives');
  lives.textContent = '';
  lives.append('Swaps');
  for (let i = 0; i < MAX_SWAPS; i++) lives.append(el('i', i < g.swaps ? 'on' : ''));
  lives.dataset.n = g.swaps;
  lives.setAttribute('aria-label', `${g.swaps} ${g.swaps === 1 ? 'swap' : 'swaps'} left`);
  $('f-mode').textContent = ui.daily ? 'Classic, daily' : 'Classic';
  $('f-seed').textContent = ui.daily ? String(g.seed) : g.seed.toString(16).toUpperCase().padStart(8, '0');
  $('f-round').textContent = String(g.round);
  $('f-lines').textContent = String(g.me.lines);
}

function setStatus(text, strong) {
  const s = $('status');
  s.textContent = '';
  if (strong) s.append(el('b', '', strong), document.createTextNode(text ? ' ' + text : ''));
  else s.textContent = text;
}

/* ---------- playing ---------- */

// Move the keyboard cursor to the legal position nearest to where it is.
function settleCursor(p) {
  const rows = ui.game.me.rows;
  ui.cur.r = clamp(ui.cur.r, 0, N - p.h);
  ui.cur.c = clamp(ui.cur.c, 0, N - p.w);
  if (canPlace(rows, p, ui.cur.r, ui.cur.c)) return;
  let best = null;
  for (let r = 0; r <= N - p.h; r++) {
    for (let c = 0; c <= N - p.w; c++) {
      if (!canPlace(rows, p, r, c)) continue;
      const d = Math.abs(r - ui.cur.r) + Math.abs(c - ui.cur.c);
      if (!best || d < best.d) best = { r, c, d };
    }
  }
  if (best) ui.cur = { r: best.r, c: best.c };
}

function select(i, kbd) {
  const g = ui.game;
  if (i >= 0 && (!g.tray[i] || g.over)) return;
  ui.sel = i;
  ui.kbd = !!kbd;
  ui.hint = null;
  clearMarks();
  if (i >= 0) {
    const p = g.tray[i];
    if (kbd) {
      settleCursor(p);
      showPreview(p, ui.cur.r, ui.cur.c);
    }
    sound.pick();
    setStatus(kbd ? 'Arrows move the piece. Enter places it.' : 'Tap the board to position the piece, then tap again to place it.');
  }
  renderTray();
}

function doPlace(i, r, c) {
  const g = ui.game;
  const res = g.place(i, r, c);
  if (!res.ok) {
    sound.bad();
    setStatus('That piece does not fit there.');
    return false;
  }
  ui.hint = null;
  sound.place();
  buzz(res.lines ? [12, 40, 18] : 8);
  popScore(r, c, res.piece, res.gained, res.lines > 0);
  clearTimeout(ui.timer);
  if (res.lines) {
    sound.clear(res.lines, res.streak);
    const gone = new Set();
    for (const row of res.fullRows) for (let x = 0; x < N; x++) gone.add(row * N + x);
    for (const col of res.fullCols) for (let y = 0; y < N; y++) gone.add(y * N + col);
    paint(res.before, gone);
    ui.timer = setTimeout(() => {
      paint();
      if (ui.sel >= 0 && ui.kbd && g.tray[ui.sel]) showPreview(g.tray[ui.sel], ui.cur.r, ui.cur.c);
    }, 270);
  } else {
    paint();
  }

  const parts = [];
  if (res.lines) parts.push(res.lines === 1 ? '1 line' : `${res.lines} lines`);
  if (res.lines && res.streak > 1) parts.push(`streak ×${res.streak}`);
  if (res.lines && g.me.rows.every((x) => x === 0)) parts.push('board cleared');
  if (res.earnedSwap) parts.push('swap earned');
  setStatus(parts.join(' · '), `+${res.gained} at ${cellName(r, c)}`);
  if (res.stuck && !res.over) setStatus('Swap one to keep going.', 'No piece fits.');

  if (ui.kbd && !res.over) {
    const next = g.tray.findIndex((p) => p && anyFit(g.me.rows, p));
    ui.sel = next;
    if (next >= 0) {
      const p = g.tray[next];
      settleCursor(p);
      if (!res.lines) showPreview(p, ui.cur.r, ui.cur.c);
    }
  } else {
    ui.sel = -1;
  }
  renderTray();
  renderStats(true);
  if (res.over) finish();
  return true;
}

// A score figure that rises from where the piece landed.
function popScore(r, c, piece, gained, hot) {
  const pop = el('span', 'pop' + (hot ? ' hot' : ''), '+' + gained);
  pop.style.left = ((c + piece.w / 2) / N) * 100 + '%';
  pop.style.top = ((r + piece.h / 2) / N) * 100 + '%';
  boardEl.parentElement.append(pop);
  setTimeout(() => pop.remove(), 900);
}

function buzz(ms) {
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch { /* optional */ }
}

// Spend a swap: trade tray piece i for a new one.
function doSwap(i) {
  const g = ui.game;
  const res = g.swap(i);
  if (!res.ok) {
    sound.bad();
    setStatus(g.swaps <= 0 ? 'No swaps left.' : 'Pick a piece to swap.');
    return false;
  }
  ui.hint = null;
  clearMarks();
  sound.swap();
  if (ui.sel === i && ui.kbd) {
    settleCursor(res.piece);
    showPreview(res.piece, ui.cur.r, ui.cur.c);
  } else if (ui.sel === i) {
    ui.sel = -1;
  }
  renderTray();
  renderStats();
  const left = `${g.swaps} ${g.swaps === 1 ? 'swap' : 'swaps'} left.`;
  if (g.stuck && !g.over) setStatus(`Swap another to keep going. ${left}`, 'Still no fit.');
  else setStatus(left, `Swapped piece ${i + 1}.`);
  if (res.over) finish();
  return true;
}

function finish() {
  const g = ui.game;
  const prev = savedBest();
  ui.newBest = g.me.score > prev;
  if (ui.newBest) {
    if (ui.daily) store.set('daily', { date: g.seed, best: g.me.score });
    else store.set('best', g.me.score);
  }
  sound.over();
  setStatus('No offered piece fits.');
  renderStats();
  setTimeout(() => { if (ui.game === g) showGameOver(); }, 700);
}

function showHint() {
  const g = ui.game;
  if (g.over || !overlayEl.hidden) return;
  if (g.stuck) { setStatus('Swap one to keep going.', 'No piece fits.'); return; }
  const m = g.hint();
  if (!m) return;
  ui.sel = -1;
  ui.hint = m;
  showPreview(g.tray[m.i], m.r, m.c, 'hint');
  renderTray();
  setStatus(`Piece ${m.i + 1} at ${cellName(m.r, m.c)}.`, 'Hint');
}

function newGame(daily) {
  clearTimeout(ui.timer);
  ui.daily = !!daily;
  ui.game = new Game({ seed: daily ? seedFromDate() : randomSeed() });
  ui.sel = -1;
  ui.hint = null;
  ui.drag = null;
  ui.newBest = false;
  ui.cur = { r: 0, c: 0 };
  floatEl.hidden = true;
  paint();
  renderTray();
  renderStats();
  setStatus('Drag a piece onto the board.');
}

/* ---------- pointer input ---------- */

function boardMetrics() {
  const rect = boardEl.getBoundingClientRect();
  return { rect, u: rect.width / N };
}

function moveFloat(d, x, y) {
  const { rect, u } = boardMetrics();
  const w = d.piece.w * u;
  const h = d.piece.h * u;
  const left = x - w / 2;
  // On touch, lift the piece clear of the finger.
  const top = y - h / 2 - (d.touch ? h / 2 + 46 : 0);
  floatEl.style.transform = `translate(${left}px, ${top}px)`;
  const c = Math.round((left - rect.left) / u);
  const r = Math.round((top - rect.top) / u);
  const inside = r >= 0 && c >= 0 && r + d.piece.h <= N && c + d.piece.w <= N;
  d.over = inside;
  if (inside) {
    d.target = showPreview(d.piece, r, c) ? { r, c } : null;
  } else {
    d.target = null;
    if (ui.shown) clearMarks();
  }
}

trayEl.addEventListener('pointerdown', (ev) => {
  const slot = ev.target.closest('.slot');
  if (!slot || slot.disabled || ui.game.over || ui.drag) return;
  if (ev.button > 0) return;
  ev.preventDefault();
  sound.unlock();
  const i = Number(slot.dataset.i);
  ui.drag = { i, slot, piece: ui.game.tray[i], x0: ev.clientX, y0: ev.clientY, moved: false, touch: ev.pointerType !== 'mouse', id: ev.pointerId, target: null, over: false };
});

// Swap buttons sit in the tray, which is rebuilt on every change, so one
// delegated pair of handlers serves them all. Same release-then-click rule as onTap.
let swapDown = null;
trayEl.addEventListener('pointerdown', (ev) => {
  const sw = ev.target.closest('.swapbtn');
  swapDown = sw && !sw.disabled ? { i: Number(sw.dataset.swap), id: ev.pointerId } : null;
});
window.addEventListener('pointerup', (ev) => {
  const d = swapDown;
  swapDown = null;
  if (!d || ev.pointerId !== d.id) return;
  const sw = ev.target.closest && ev.target.closest('.swapbtn');
  if (!sw || Number(sw.dataset.swap) !== d.i) return;
  lastTap = Date.now();
  sound.unlock();
  doSwap(d.i);
});
trayEl.addEventListener('click', (ev) => {
  const sw = ev.target.closest('.swapbtn');
  if (!sw || sw.disabled || Date.now() - lastTap < 700) return;
  sound.unlock();
  doSwap(Number(sw.dataset.swap));
});

window.addEventListener('pointermove', (ev) => {
  const d = ui.drag;
  if (!d || ev.pointerId !== d.id) return;
  if (!d.moved) {
    if (Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < 7) return;
    d.moved = true;
    ui.sel = -1;
    ui.hint = null;
    measure();
    floatEl.textContent = '';
    floatEl.append(pieceEl(d.piece, 'lift'));
    floatEl.style.setProperty('--u', boardMetrics().u + 'px');
    floatEl.hidden = false;
    d.slot.classList.add('dragging');
    d.slot.classList.remove('sel', 'hinted');
  }
  ev.preventDefault();
  moveFloat(d, ev.clientX, ev.clientY);
}, { passive: false });

function endDrag(ev, cancelled) {
  const d = ui.drag;
  if (!d || (ev && ev.pointerId !== d.id)) return;
  ui.drag = null;
  if (!d.moved) {
    if (!cancelled) select(d.i === ui.sel ? -1 : d.i, false);
    return;
  }
  floatEl.hidden = true;
  if (!cancelled && d.target) {
    ui.kbd = false;
    doPlace(d.i, d.target.r, d.target.c);
  } else {
    clearMarks();
    if (!cancelled && d.over) {
      sound.bad();
      setStatus('That piece does not fit there.');
    }
    renderTray();
  }
}
window.addEventListener('pointerup', (ev) => endDrag(ev, false));
window.addEventListener('pointercancel', (ev) => endDrag(ev, true));

function anchorAt(piece, x, y) {
  const { rect, u } = boardMetrics();
  const c = Math.floor((x - rect.left) / u) - Math.floor((piece.w - 1) / 2);
  const r = Math.floor((y - rect.top) / u) - Math.floor((piece.h - 1) / 2);
  return { r: clamp(r, 0, N - piece.h), c: clamp(c, 0, N - piece.w) };
}

boardEl.addEventListener('pointermove', (ev) => {
  if (ui.drag || ui.sel < 0 || ev.pointerType !== 'mouse') return;
  const p = ui.game.tray[ui.sel];
  if (!p) return;
  const a = anchorAt(p, ev.clientX, ev.clientY);
  if (ui.shown && a.r === ui.cur.r && a.c === ui.cur.c) return;
  ui.cur = a;
  ui.kbd = false;
  showPreview(p, a.r, a.c);
});

onTap(boardEl, (ev) => {
  if (ui.sel < 0 || ui.drag) return;
  const p = ui.game.tray[ui.sel];
  if (!p) return;
  const a = anchorAt(p, ev.clientX, ev.clientY);
  const touch = ev.pointerType === 'touch' || ev.pointerType === 'pen';
  // On touch the first tap positions the piece and a second tap on the same spot places it.
  if (touch && !(ui.shown && a.r === ui.cur.r && a.c === ui.cur.c)) {
    ui.cur = a;
    showPreview(p, a.r, a.c);
    return;
  }
  ui.cur = a;
  ui.kbd = false;
  if (!doPlace(ui.sel, a.r, a.c)) showPreview(p, a.r, a.c);
});

/* ---------- keyboard ---------- */

window.addEventListener('keydown', (ev) => {
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
  if (!overlayEl.hidden) {
    if (ev.key === 'Escape' && overlayEl.dataset.closable === '1') closeCard();
    return;
  }
  const g = ui.game;
  const k = ev.key;
  if (k === '1' || k === '2' || k === '3') {
    select(Number(k) - 1, true);
    ev.preventDefault();
    return;
  }
  if (k === 'h' || k === 'H') { showHint(); return; }
  if (k === 's' || k === 'S') {
    if (ui.sel >= 0 && g.tray[ui.sel]) { ui.kbd = true; doSwap(ui.sel); } else setStatus('Pick a piece with 1, 2 or 3, then press S to swap it.');
    return;
  }
  if (k === 'Escape') { select(-1); setStatus('Drag a piece onto the board.'); return; }
  if (ui.sel < 0 || !g.tray[ui.sel]) return;
  const p = g.tray[ui.sel];
  const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
  if (move) {
    ui.kbd = true;
    ui.cur.r = clamp(ui.cur.r + move[0], 0, N - p.h);
    ui.cur.c = clamp(ui.cur.c + move[1], 0, N - p.w);
    showPreview(p, ui.cur.r, ui.cur.c);
    ev.preventDefault();
    return;
  }
  if (k === 'Enter' || k === ' ') {
    if (ev.target.closest && ev.target.closest('button, a')) return;
    ui.kbd = true;
    if (!doPlace(ui.sel, ui.cur.r, ui.cur.c)) showPreview(p, ui.cur.r, ui.cur.c);
    ev.preventDefault();
  }
});

/* ---------- cards ---------- */

function openCard(nodes, closable) {
  cardEl.textContent = '';
  cardEl.append(...nodes);
  overlayEl.dataset.closable = closable ? '1' : '0';
  overlayEl.hidden = false;
  const first = cardEl.querySelector('button:not(:disabled)');
  if (first) first.focus();
}

function closeCard() {
  overlayEl.hidden = true;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}

onTap(overlayEl, (ev) => {
  if (ev.target === overlayEl && overlayEl.dataset.closable === '1') closeCard();
});

function button(label, cls, onClick) {
  const b = el('button', 'pill ' + cls, label);
  b.type = 'button';
  onTap(b, () => { sound.unlock(); onClick(); });
  return b;
}

function title(text) {
  const h = el('h2');
  h.id = 'card-title';
  h.textContent = text;
  return h;
}

function showStart() {
  const h = el('h2');
  h.id = 'card-title';
  h.append('Gr', el('span', '', '8'), ' Grid');
  const sub = el('p', '', 'Drag the pieces onto the board. Fill a row or a column to clear it. Three swaps keep you alive when nothing fits.');
  const actions = el('div', 'actions');
  actions.append(
    button('Play', 'primary big', () => { newGame(false); closeCard(); }),
    button('Today’s daily', 'big', () => { newGame(true); closeCard(); }),
  );
  const note = el('p', 'sub', 'Classic mode. Free, with no Claude calls. Director mode, where Claude reacts to how you play, is being built.');
  const ver = el('p', 'version', 'Version ' + __VERSION__);
  ver.id = 'version';
  openCard([h, sub, actions, note, ver], true);
}

function toggle(label, on, onChange) {
  const b = el('button', 'pill sw big', label);
  b.type = 'button';
  b.setAttribute('aria-pressed', String(on));
  onTap(b, () => {
    const next = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(next));
    onChange(next);
  });
  return b;
}

// Everything that is not needed mid-move lives here.
function showMenu() {
  const g = ui.game;
  const actions = el('div', 'sheet-actions');
  actions.append(
    button('New game', 'primary big', () => { newGame(false); closeCard(); }),
    button('Today’s daily', 'big', () => { newGame(true); closeCard(); }),
    toggle('Sound', sound.isOn(), (on) => {
      sound.setOn(on);
      store.set('sound', on);
      if (on) { sound.unlock(); sound.pick(); }
    }),
    toggle('Dark theme', currentTheme() === 'dark', (on) => {
      const next = on ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      store.set('theme', next);
    }),
    button('How it works', 'big', showHow),
    button('Close', 'big', closeCard),
  );
  const rows = el('div', 'rows');
  rows.append(
    row('Mode', ui.daily ? 'Classic, daily' : 'Classic'),
    row('Seed', ui.daily ? String(g.seed) : g.seed.toString(16).toUpperCase().padStart(8, '0')),
    row('Round', String(g.round)),
    row('Lines cleared', String(g.me.lines)),
    row('Best', fmt(Math.max(savedBest(), g.me.score))),
    row('Version', __VERSION__),
  );
  const links = el('p', 'links');
  const a1 = el('a', '', 'Built by TR Solutions');
  a1.href = 'https://trsolutions.dev/';
  const a2 = el('a', '', 'Source on GitHub');
  a2.href = 'https://github.com/mrichardsJBOIT/gr8-grid';
  const a3 = el('a', '', 'More by Gr8ful.Dev');
  a3.href = 'https://claude.ai/u/gr8fuldev';
  for (const a of [a1, a2, a3]) { a.target = '_blank'; a.rel = 'noopener'; }
  links.append(a1, a2, a3);
  openCard([title('Menu'), actions, rows, links], true);
}

function row(label, value) {
  const d = el('div');
  d.append(el('span', '', label), el('span', '', value));
  return d;
}

function showGameOver() {
  const g = ui.game;
  const head = title('No piece fits');
  const score = el('p', 'bigscore', fmt(g.me.score));
  if (ui.newBest) score.append(el('span', 'badge', 'New best'));
  const diff = g.me.score - g.ghost.score;
  let verdict = diff > 0 ? `You beat the ghost by ${fmt(diff)}.` : diff < 0 ? `The ghost finished ${fmt(-diff)} ahead.` : 'You tied the ghost.';
  if (g.ghost.skipped) verdict += ` It skipped ${g.ghost.skipped} ${g.ghost.skipped === 1 ? 'piece' : 'pieces'} that did not fit its board.`;
  const rows = el('div', 'rows');
  rows.append(
    row('Ghost, same pieces', fmt(g.ghost.score)),
    row('Rounds', String(g.round)),
    row('Lines cleared', String(g.me.lines)),
    row('Best streak', '×' + g.me.bestStreak),
    row('Most lines at once', String(g.me.bestClear)),
    row('Swaps used', String(g.swapsUsed)),
  );
  const nodes = [head, score, el('p', '', verdict), rows];
  const tp = g.turningPoint();
  if (tp) {
    nodes.push(el('p', 'sub', `Turning point: placement ${tp.move}, in round ${tp.round}, at ${cellName(tp.r, tp.c)}. The board lost the most open space there.`));
  }
  const actions = el('div', 'actions');
  actions.append(
    button('Play again', 'primary big', () => { newGame(ui.daily); closeCard(); }),
    button(ui.daily ? 'Play Classic' : 'Play today’s daily', 'big', () => { newGame(!ui.daily); closeCard(); }),
    button('View board', 'big', closeCard),
  );
  nodes.push(actions);
  openCard(nodes, true);
}

function showHow() {
  const how = el('div', 'how');
  const add = (h, text) => { how.append(el('h3', '', h), el('p', '', text)); };
  add('Play', 'Each round offers three pieces. Drag them onto the board, or pick one and place it with the keys. Pieces do not rotate. A full row or column clears. The game ends when no offered piece fits.');
  add('Scoring', 'One point per cell placed. Clearing n lines at once scores 10 × n × n × your streak. The streak grows with each clear and resets after three placements without one. Emptying the board adds 150.');
  add('Fair deals', 'A local solver checks every set before you see it: all three pieces can be placed in some order. If you get stuck, it came from a placement, not from the deal.');
  add('Swaps', 'You start with three swaps. Tap the round button on a piece to trade it for a new one. If no piece fits, a swap keeps the game alive, so they work like lives. Clearing three or more lines with one piece earns a swap back, up to three.');
  add('Ghost', 'The same solver plays your pieces on its own hidden board. Its score is the number to beat. It skips a piece when the piece does not fit its board, and it has no swaps.');
  add('Daily', 'The daily game uses the date as its seed, so everyone starts from the same pieces. Later sets can differ, because each set is checked against your own board.');
  add('Keys', '1, 2 and 3 pick a piece. Arrows move it. Enter places it. S swaps it. H shows a hint. Esc puts it back.');
  add('Modes', 'Classic is the only mode in this build. It makes no Claude calls and sends nothing anywhere. Director mode, where Claude reacts to how you play on your own Claude plan, is being built.');
  add('Your data', 'Best scores and settings are kept in this browser only. Nothing else is stored.');
  const actions = el('div', 'actions');
  actions.append(button('Close', 'primary big', closeCard));
  openCard([title('How it works'), how, actions], true);
}

/* ---------- settings ---------- */

function currentTheme() {
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'dark' || attr === 'light') return attr;
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

onTap($('btn-hint'), () => { sound.unlock(); showHint(); });
onTap($('btn-menu'), () => { sound.unlock(); showMenu(); });

/* ---------- start ---------- */

store.load();
const savedTheme = store.get('theme', null);
if (savedTheme === 'dark' || savedTheme === 'light') document.documentElement.setAttribute('data-theme', savedTheme);
sound.setOn(store.get('sound', true));
store.set('mode', 'classic');
buildBoard();
newGame(false);
measure();
if (window.ResizeObserver) new ResizeObserver(measure).observe(boardEl);
window.addEventListener('resize', measure);
showStart();

// Test hook: lets the end-to-end tests read state and drive moves.
window.__gr8 = {
  get game() { return ui.game; },
  ui,
  place: doPlace,
  hint: () => ui.game.hint(),
  swap: doSwap,
  newGame,
};
