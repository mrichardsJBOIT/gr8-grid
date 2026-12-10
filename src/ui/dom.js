// Page helpers shared by both modes: element shortcuts, the tap rule for
// buttons, and the overlay card (start, menu, game over, how it works).
import { sound } from './sound.js';

export const $ = (id) => document.getElementById(id);
export const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
export const fmt = (n) => Number(n).toLocaleString('en-AU');
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* ---------- taps ---------- */

// Run `fn` when `node` is tapped or clicked. It acts on pointer release,
// because some touch browsers do not always send a click for a quick tap,
// most often straight after a drag. Any click that follows a handled tap
// is ignored everywhere, so it cannot land on whatever is now underneath.
let lastTap = 0;
export const markTap = () => { lastTap = Date.now(); };
export const tappedWithin = (ms) => Date.now() - lastTap < ms;

export function onTap(node, fn) {
  let down = null;
  node.addEventListener('pointerdown', (ev) => {
    down = ev.button > 0 ? null : { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
  });
  node.addEventListener('pointerup', (ev) => {
    const d = down;
    down = null;
    if (!d || d.id !== ev.pointerId || Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 12) return;
    markTap();
    fn(ev);
  });
  node.addEventListener('pointercancel', () => { down = null; });
  node.addEventListener('click', (ev) => {
    if (tappedWithin(700)) return;
    fn(ev);
  });
}
// Stop the click a touch would otherwise send after a handled tap, so it
// cannot follow a link that has just been uncovered.
window.addEventListener('touchend', (ev) => {
  if (tappedWithin(80) && ev.cancelable) ev.preventDefault();
}, { passive: false });
window.addEventListener('click', (ev) => {
  if (tappedWithin(700) && ev.target.closest && ev.target.closest('a')) ev.preventDefault();
}, true);

/* ---------- cards ---------- */

const overlayEl = $('overlay');
const cardEl = $('card');
let onClose = null;

export const cardOpen = () => !overlayEl.hidden;
export const cardClosable = () => overlayEl.dataset.closable === '1';

// Show a card. `whenClosed` runs when it is closed without starting a game.
export function openCard(nodes, closable, whenClosed) {
  cardEl.textContent = '';
  cardEl.append(...nodes);
  overlayEl.dataset.closable = closable ? '1' : '0';
  overlayEl.hidden = false;
  onClose = whenClosed || null;
  // Focus the main action, so a mode or option button never looks picked by focus alone.
  const first = cardEl.querySelector('button.primary:not(:disabled)') || cardEl.querySelector('button:not(:disabled)');
  if (first) first.focus();
}

// Close the card. `quiet` skips the closed-without-starting callback.
export function closeCard(quiet) {
  overlayEl.hidden = true;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  const fn = onClose;
  onClose = null;
  if (fn && quiet !== true) fn();
}

onTap(overlayEl, (ev) => {
  if (ev.target === overlayEl && cardClosable()) closeCard();
});

export function button(label, cls, onClick) {
  const b = el('button', 'pill ' + cls, label);
  b.type = 'button';
  onTap(b, () => { sound.unlock(); onClick(); });
  return b;
}

export function toggle(label, on, onChange) {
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

// A row of pills where exactly one is chosen.
export function choice(options, chosen, onChange) {
  const wrap = el('div', 'actions choice');
  const buttons = options.map(({ value, label }) => {
    const b = el('button', 'pill', label);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(value === chosen));
    onTap(b, () => {
      buttons.forEach((x, i) => x.setAttribute('aria-pressed', String(options[i].value === value)));
      onChange(value);
    });
    return b;
  });
  wrap.append(...buttons);
  return wrap;
}

export function title(text) {
  const h = el('h2');
  h.id = 'card-title';
  h.textContent = text;
  return h;
}

export function row(label, value) {
  const d = el('div');
  d.append(el('span', '', label), el('span', '', value));
  return d;
}

export function buzz(ms) {
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch { /* optional */ }
}
