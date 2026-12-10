// End-to-end test for Classic mode against the built docs/index.html.
// Run with: npm run build && npm run test:e2e
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const url = pathToFileURL(resolve(root, 'docs/index.html')).href;
const shots = resolve(root, 'test/e2e/shots');
mkdirSync(shots, { recursive: true });

// A fake Claude runtime. Classic must never ask for it or call it.
const spy = () => {
  window.__useCalls = [];
  window.__sampleCalls = 0;
  const sample = async () => { window.__sampleCalls++; return { text: '', truncated: false }; };
  sample.json = async () => { window.__sampleCalls++; return {}; };
  window.claude = { use: async (name) => { window.__useCalls.push(name); return name === 'sample' ? sample : null; } };
};

async function open(browser, opts) {
  const context = await browser.newContext(opts);
  await context.addInitScript(spy);
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  await page.waitForFunction(() => window.__gr8 && window.__gr8.game);
  return { context, page, errors };
}

const state = (page) => page.evaluate(() => {
  const g = window.__gr8.game;
  return { placed: g.placed, score: g.me.score, over: g.over, round: g.round, ghost: g.ghost.score };
});

// Screen geometry for dropping tray piece i with its top-left on cell (r, c).
const geometry = (page, m) => page.evaluate(({ i, r, c }) => {
  const g = window.__gr8.game;
  const p = g.tray[i];
  const b = document.getElementById('board').getBoundingClientRect();
  const s = document.querySelectorAll('.slot')[i].getBoundingClientRect();
  const u = b.width / 8;
  return { from: { x: s.x + s.width / 2, y: s.y + s.height / 2 }, left: b.x + c * u, top: b.y + r * u, w: p.w * u, h: p.h * u };
}, m);

async function desktop(browser) {
  const { context, page, errors } = await open(browser, { viewport: { width: 1280, height: 800 } });
  assert.equal(await page.locator('#overlay').isVisible(), true, 'start card shows');
  assert.match(await page.locator('#version').textContent(), /^Version \d+\.\d+\.\d+$/, 'start card shows the version');
  await page.screenshot({ path: resolve(shots, 'desktop-start.png') });
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  assert.equal(await page.locator('#overlay').isVisible(), false);

  // Side panel sits beside the board, not over it.
  const overlap = await page.evaluate(() => {
    const a = document.querySelector('.play').getBoundingClientRect();
    const b = document.querySelector('.side').getBoundingClientRect();
    return !(b.left >= a.right || b.right <= a.left || b.top >= a.bottom || b.bottom <= a.top);
  });
  assert.equal(overlap, false, 'side panel must not cover the play area');

  // 1. Mouse drag.
  let m = await page.evaluate(() => window.__gr8.hint());
  let geo = await geometry(page, m);
  await page.mouse.move(geo.from.x, geo.from.y);
  await page.mouse.down();
  await page.mouse.move(geo.left + geo.w / 2, geo.top + geo.h / 2, { steps: 8 });
  assert.ok(await page.locator('.cell.pv').count() > 0, 'drag shows a preview');
  await page.mouse.up();
  assert.equal((await state(page)).placed, 1, 'mouse drag places a piece');

  // 2. Keyboard.
  m = await page.evaluate(() => window.__gr8.hint());
  await page.keyboard.press(String(m.i + 1));
  const cur = await page.evaluate(() => ({ ...window.__gr8.ui.cur }));
  for (let k = 0; k < Math.abs(m.r - cur.r); k++) await page.keyboard.press(m.r > cur.r ? 'ArrowDown' : 'ArrowUp');
  for (let k = 0; k < Math.abs(m.c - cur.c); k++) await page.keyboard.press(m.c > cur.c ? 'ArrowRight' : 'ArrowLeft');
  await page.keyboard.press('Enter');
  assert.equal((await state(page)).placed, 2, 'keyboard places a piece');

  // 3. Click to select, click to place.
  await page.keyboard.press('Escape');
  m = await page.evaluate(() => window.__gr8.hint());
  geo = await geometry(page, m);
  await page.mouse.click(geo.from.x, geo.from.y);
  const u = geo.w / (await page.evaluate((i) => window.__gr8.game.tray[i].w, m.i));
  const pc = await page.evaluate((i) => { const p = window.__gr8.game.tray[i]; return { w: p.w, h: p.h }; }, m.i);
  await page.mouse.click(geo.left + (Math.floor((pc.w - 1) / 2) + 0.5) * u, geo.top + (Math.floor((pc.h - 1) / 2) + 0.5) * u);
  assert.equal((await state(page)).placed, 3, 'click-select then click-place works');

  // 3b. Swap button trades a piece and costs a swap; S swaps the picked piece.
  const idBefore = await page.evaluate(() => window.__gr8.game.tray.map((p) => p && p.id));
  const which = idBefore.findIndex(Boolean);
  await page.locator('.swapbtn').nth(which).click();
  assert.equal(await page.locator('#lives').getAttribute('data-n'), '2', 'swap counter drops');
  assert.equal(await page.locator('#lives i.on').count(), 2, 'two swap dots stay lit');
  const idAfter = await page.evaluate(() => window.__gr8.game.tray.map((p) => p && p.id));
  assert.notEqual(idAfter[which], idBefore[which], 'the piece changed');
  assert.equal((await state(page)).placed, 3, 'swapping does not place anything');
  await page.keyboard.press(String(which + 1));
  await page.keyboard.press('s');
  assert.equal(await page.locator('#lives').getAttribute('data-n'), '1', 'S swaps the picked piece');
  await page.keyboard.press('Escape');

  // 4. Hint button marks the board.
  await page.getByRole('button', { name: 'Hint' }).click();
  assert.ok(await page.locator('.cell.hint').count() > 0, 'hint highlights cells');

  // 5. Play 25 rounds on hints, then badly until the game ends.
  const end = await page.evaluate(() => {
    const api = window.__gr8;
    while (!api.game.over && api.game.round < 25) { const h = api.hint(); api.place(h.i, h.r, h.c); }
    let guard = 0;
    while (!api.game.over && guard++ < 5000) {
      const g = api.game;
      const opts = [];
      g.tray.forEach((p, i) => { if (!p) return; for (let r = 0; r <= 8 - p.h; r++) for (let c = 0; c <= 8 - p.w; c++) if (g.canPlace(i, r, c)) opts.push([i, r, c]); });
      if (!opts.length) { api.swap(g.tray.findIndex(Boolean)); continue; } // stuck: spend a swap
      const [i, r, c] = opts[(guard * 7919) % opts.length];
      api.place(i, r, c);
    }
    return { over: api.game.over, score: api.game.me.score, round: api.game.round, lines: api.game.me.lines, swaps: api.game.swaps };
  });
  assert.equal(end.over, true, 'game reaches game over');
  assert.equal(end.swaps, 0, 'the game only ends once every swap is spent');
  assert.ok(end.lines > 0 && end.score > 0);
  await page.getByRole('heading', { name: 'No piece fits' }).waitFor({ timeout: 3000 });
  await page.screenshot({ path: resolve(shots, 'desktop-gameover.png') });
  await page.getByRole('button', { name: 'Play again' }).click();
  const fresh = await state(page);
  assert.equal(fresh.placed, 0);
  assert.equal(fresh.over, false);

  // 6. Best score survives a reload (browser storage).
  await page.reload();
  await page.waitForFunction(() => window.__gr8 && window.__gr8.game);
  const best = await page.locator('#s-best').textContent();
  assert.equal(Number(best.replace(/,/g, '')), end.score, 'best score is restored');

  // 7. Theme toggle and mid-game screenshot.
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.evaluate(() => { const api = window.__gr8; for (let k = 0; k < 14; k++) { const h = api.hint(); api.place(h.i, h.r, h.c); } });
  await page.keyboard.press('1');
  await page.waitForTimeout(350);
  await page.screenshot({ path: resolve(shots, 'desktop-light.png') });
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.screenshot({ path: resolve(shots, 'desktop-menu.png') });
  await page.getByRole('button', { name: 'Dark theme' }).click();
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark');
  await page.keyboard.press('Escape');
  await page.screenshot({ path: resolve(shots, 'desktop-dark.png') });
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'How it works' }).click();
  await page.screenshot({ path: resolve(shots, 'desktop-how.png') });
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#overlay').isVisible(), false, 'Escape closes the card');

  const calls = await page.evaluate(() => ({ use: window.__useCalls.length, sample: window.__sampleCalls }));
  assert.equal(calls.sample, 0, 'Classic must never invoke the sample function');
  assert.equal(calls.use, 0, 'Classic must not even request a Claude capability');
  assert.deepEqual(errors, [], 'no console errors');
  await context.close();
  return end;
}

async function phone(browser) {
  const { context, page, errors } = await open(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await page.getByRole('button', { name: 'Play', exact: true }).tap();
  const fit = await page.evaluate(() => {
    const b = document.getElementById('board').getBoundingClientRect();
    const t = document.getElementById('tray').getBoundingClientRect();
    return { scrollH: document.documentElement.scrollHeight, scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, innerH: window.innerHeight, boardW: b.width, trayBottom: t.bottom };
  });
  assert.ok(fit.scrollW <= fit.innerW, 'no sideways scroll on a phone');
  assert.ok(fit.boardW >= 300, `board is a usable size (${fit.boardW})`);
  assert.ok(fit.trayBottom <= fit.innerH, 'board and tray fit on one phone screen');
  assert.ok(fit.boardW >= fit.innerW - 40, `the board spans the phone screen (${fit.boardW} of ${fit.innerW})`);
  assert.ok(fit.scrollH <= fit.innerH + 1, `the whole game fits one screen without scrolling (${fit.scrollH} > ${fit.innerH})`);

  // Tapping a swap button swaps, and does not start a drag or select the piece.
  const slot = await page.evaluate(() => window.__gr8.game.tray.findIndex(Boolean));
  await page.locator('.swapbtn').nth(slot).tap();
  assert.equal(await page.locator('#lives').getAttribute('data-n'), '2');
  assert.equal(await page.evaluate(() => window.__gr8.ui.sel), -1);
  const sizes = await page.evaluate(() => [...document.querySelectorAll('.swapbtn')].map((b) => b.getBoundingClientRect().width));
  assert.ok(sizes.every((w) => w >= 30), 'swap buttons are big enough to tap');

  // Touch drag through the browser's real touch pipeline.
  const cdp = await context.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  for (let n = 1; n <= 3; n++) {
    const m = await page.evaluate(() => window.__gr8.hint());
    const geo = await geometry(page, m);
    const tx = geo.left + geo.w / 2;
    const ty = geo.top + geo.h + 46; // the piece floats above the finger
    await touch('touchStart', geo.from.x, geo.from.y);
    for (let s = 1; s <= 8; s++) await touch('touchMove', geo.from.x + ((tx - geo.from.x) * s) / 8, geo.from.y + ((ty - geo.from.y) * s) / 8);
    if (n === 1) await page.screenshot({ path: resolve(shots, 'phone-drag.png') });
    await touch('touchEnd');
    assert.equal((await state(page)).placed, n, `touch drag ${n} places a piece`);
  }

  await page.evaluate(() => { const api = window.__gr8; for (let k = 0; k < 16; k++) { const h = api.hint(); api.place(h.i, h.r, h.c); } });
  await page.waitForTimeout(350);
  await page.screenshot({ path: resolve(shots, 'phone-light.png') });
  // Straight after raw touch drags, a tap on Hint and on Menu must still register.
  await page.locator('#btn-hint').tap();
  assert.ok(await page.locator('.cell.hint').count() > 0, 'Hint responds to a tap after drags');
  await page.locator('#btn-menu').tap();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#overlay').isVisible(), true, 'Menu opens from a tap after drags');
  await page.screenshot({ path: resolve(shots, 'phone-menu.png') });
  await page.getByRole('button', { name: 'Close' }).tap();
  assert.equal(await page.locator('#overlay').isVisible(), false, 'Menu closes');
  assert.equal(page.url().startsWith('file:'), true, 'closing the menu did not follow a link underneath');

  const calls = await page.evaluate(() => ({ use: window.__useCalls.length, sample: window.__sampleCalls }));
  assert.equal(calls.sample, 0);
  assert.equal(calls.use, 0);
  assert.deepEqual(errors, []);
  await context.close();
}

const browser = await chromium.launch();
try {
  const end = await desktop(browser);
  console.log(`ok desktop: mouse, keyboard, click, hint, game over at round ${end.round} with ${end.score}, storage, themes`);
  await phone(browser);
  console.log('ok phone: layout fits, touch drag places pieces');
  console.log('ok zero Claude calls in Classic, no console errors');
} finally {
  await browser.close();
}
