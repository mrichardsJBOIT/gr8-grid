// End-to-end test for Drop mode, the mode picker, separate best scores and
// the ghost board, against the built docs/index.html. Classic's own checks
// are in classic.e2e.mjs and run unchanged.
// Run with: npm run build && node test/e2e/drop.e2e.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const url = pathToFileURL(resolve(root, 'docs/index.html')).href;
const shots = resolve(root, 'test/e2e/shots');
mkdirSync(shots, { recursive: true });

// A fake Claude runtime. Neither mode may ask for it or call it.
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

const drop = (page) => page.evaluate(() => {
  const s = window.__gr8.drop;
  const g = s.game;
  return {
    mode: window.__gr8.mode, H: g.H, seed: g.seed, score: g.score, lines: g.lines, magic: g.magic, pieces: g.pieces, over: g.over,
    swapped: g.swapped, paused: s.paused, guide: s.guide, daily: s.daily,
    cur: g.cur && { r: g.cur.r, c: g.cur.c, w: g.cur.w, h: g.cur.h, cells: JSON.stringify(g.cur.cells), digits: g.cur.digits.join() },
    next: g.next && g.next.digits.join(),
  };
});
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('gr8grid.v1') || '{}'));
const calls = (page) => page.evaluate(() => ({ use: window.__useCalls.length, sample: window.__sampleCalls }));

// Set up the well so the next drop clears the bottom row on exactly 40:
// seven blocks summing to 35, and a single 5 falling into the last gap.
const rigMagic = (page) => page.evaluate(() => {
  const g = window.__gr8.drop.game;
  const W = 8;
  const r = g.H - 1;
  g.val.fill(0);
  g.col.fill(0);
  for (let c = 0; c < 7; c++) { g.val[r * W + c] = 5; g.col[r * W + c] = 3; }
  g.cur = { cells: [[0, 0]], digits: [5], colour: 1, h: 1, w: 1, r: 0, c: 7 };
});

// Fill the well, leaving two gaps in every row so nothing clears, so the
// next piece cannot come in at the top.
const rigFull = (page) => page.evaluate(() => {
  const g = window.__gr8.drop.game;
  const W = 8;
  for (let r = 0; r < g.H; r++) for (let c = 0; c < W; c++) { const on = c < 6; g.val[r * W + c] = on ? 1 : 0; g.col[r * W + c] = on ? 2 : 0; }
  g.cur = { cells: [[0, 0]], digits: [1], colour: 1, h: 1, w: 1, r: 0, c: 7 };
});

async function desktop(browser) {
  const { context, page, errors } = await open(browser, { viewport: { width: 1280, height: 800 } });

  // The game opens on Classic, with the mode picker on the start card.
  assert.equal(await page.evaluate(() => document.documentElement.dataset.mode), 'classic', 'opens on Classic');
  assert.equal(await page.locator('.mode[data-mode="classic"]').getAttribute('aria-pressed'), 'true', 'Classic is picked');
  assert.match(await page.locator('#card').textContent(), /Ghost: the solver plays your pieces on its own board/, 'start card explains the ghost');
  assert.equal(await page.getByRole('button', { name: '12 rows' }).count(), 0, 'Drop options are hidden for Classic');

  // Pick Drop: its options appear. Choose 12 rows and play.
  await page.locator('.mode[data-mode="drop"]').click();
  assert.equal(await page.locator('.mode[data-mode="drop"]').getAttribute('aria-pressed'), 'true');
  assert.match(await page.locator('#version').textContent(), /^Version \d+\.\d+\.\d+$/, 'version shows with Drop picked');
  await page.getByRole('button', { name: '12 rows' }).click();
  assert.equal(await page.getByRole('button', { name: '12 rows' }).getAttribute('aria-pressed'), 'true');
  await page.screenshot({ path: resolve(shots, 'drop-desktop-start.png') });
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  assert.equal(await page.locator('#overlay').isVisible(), false);
  assert.equal(await page.locator('#play-drop').isVisible(), true, 'Drop is on screen');
  assert.equal(await page.locator('#play').isVisible(), false, 'Classic is not');
  assert.equal(await page.locator('#btn-hint').isVisible(), false, 'Hint is a Classic button');
  let d = await drop(page);
  assert.equal(d.mode, 'drop');
  assert.equal(d.H, 12, 'the chosen well height');
  assert.equal(await page.locator('#dboard .cell').count(), 96, '8 by 12 cells');

  // A piece falls on its own.
  const r0 = d.cur.r;
  await page.waitForFunction((r) => window.__gr8.drop.game.cur && window.__gr8.drop.game.cur.r > r, r0, { timeout: 3000 });

  // Steer, turn, swap and the landing guide, from the keyboard.
  d = await drop(page);
  await page.keyboard.press('ArrowLeft');
  assert.equal((await drop(page)).cur.c, d.cur.c - 1, 'left arrow steers');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  assert.equal((await drop(page)).cur.c, d.cur.c + 1, 'right arrow steers');
  // Turn a piece we know changes shape.
  await page.evaluate(() => { window.__gr8.drop.game.cur = { cells: [[0, 0], [0, 1], [0, 2]], digits: [1, 2, 3], colour: 1, h: 1, w: 3, r: 1, c: 2 }; });
  await page.keyboard.press('ArrowUp');
  d = await drop(page);
  assert.equal(d.cur.w, 1, 'up arrow turns the piece');
  assert.equal(d.cur.h, 3);
  assert.equal(d.cur.digits, '1,2,3', 'numbers stay on their blocks');
  const nextBefore = d.next;
  await page.keyboard.press('s');
  d = await drop(page);
  assert.equal(d.swapped, true, 'S swaps');
  assert.equal(d.cur.digits, nextBefore, 'the next piece is now falling');
  assert.equal(await page.locator('#b-swap').isDisabled(), true, 'swap waits for the next piece');
  assert.ok(await page.locator('#dboard .cell.trail, #dboard .cell.touch').count() > 0, 'landing guide shows');
  await page.keyboard.press('g');
  assert.equal(await page.locator('#dboard .cell.trail, #dboard .cell.touch').count(), 0, 'G hides the landing guide');
  await page.keyboard.press('g');
  assert.ok(await page.locator('#dboard .cell.trail, #dboard .cell.touch').count() > 0, 'G shows it again');

  // Pause stops the fall.
  await page.keyboard.press('p');
  d = await drop(page);
  assert.equal(d.paused, true);
  await page.waitForTimeout(1100);
  assert.equal((await drop(page)).cur.r, d.cur.r, 'nothing falls while paused');
  assert.equal(await page.locator('#btn-pause').textContent(), 'Resume');
  await page.keyboard.press('p');
  assert.equal((await drop(page)).paused, false);

  // A drop locks the piece; the next one comes in.
  const before = (await drop(page)).pieces;
  await page.keyboard.press('Space');
  await page.waitForTimeout(500);
  assert.equal((await drop(page)).pieces, before + 1, 'Space drops and locks the piece');

  // A magic line: the row clears, scores, and is celebrated.
  await rigMagic(page);
  await page.locator('#d-sums span.hit').waitFor({ timeout: 2000 });
  assert.equal(await page.locator('#d-sums span.hit').textContent(), '= 40', 'the readout shows the row would land on 40');
  d = await drop(page);
  await page.keyboard.press('Space');
  await page.locator('.cheer.big').waitFor({ timeout: 1500 });
  assert.match(await page.locator('.cheer.big').textContent(), /Magic line/);
  await page.screenshot({ path: resolve(shots, 'drop-desktop-magic.png') });
  const after = await drop(page);
  assert.equal(after.lines, d.lines + 1, 'the row clears');
  assert.equal(after.magic, d.magic + 1, 'it counts as a magic line');
  assert.equal(after.score, d.score + 1 + 10 + 150, 'one block, one line and the magic bonus');
  assert.equal(await page.locator('#d-magic').textContent(), String(after.magic));
  await page.waitForTimeout(900);

  // Game over, and the best is stored for this height only, apart from Classic.
  await rigFull(page);
  await page.keyboard.press('Space');
  await page.getByRole('heading', { name: 'The well is full' }).waitFor({ timeout: 3000 });
  d = await drop(page);
  assert.equal(d.over, true);
  await page.screenshot({ path: resolve(shots, 'drop-desktop-gameover.png') });
  let store = await saved(page);
  assert.equal(store.dropBest && store.dropBest['12'], d.score, 'Drop best is kept for the 12-row well');
  assert.equal(store.dropBest['8'], undefined, 'and not for other heights');
  assert.equal(store.best, undefined, 'Classic best is untouched');

  // Play again keeps the height; the daily well is always 12 rows.
  await page.getByRole('button', { name: 'Play again' }).click();
  d = await drop(page);
  assert.equal(d.over, false);
  assert.equal(d.H, 12);
  assert.equal(d.score, 0);
  await page.getByRole('button', { name: 'Menu' }).click();
  assert.equal(await page.locator('.mode[data-mode="drop"]').getAttribute('aria-pressed'), 'true', 'Menu has the mode picker');
  assert.equal(await page.getByRole('button', { name: 'Landing guide' }).count(), 1, 'Drop options in the Menu');
  assert.equal((await drop(page)).paused, true, 'opening the Menu pauses Drop');
  await page.getByRole('button', { name: '8 rows' }).click();
  await page.getByRole('button', { name: 'Today’s daily' }).click();
  d = await drop(page);
  assert.equal(d.daily, true);
  assert.equal(d.H, 12, 'the daily well is 12 rows whatever height is picked');
  const today = new Date();
  assert.equal(d.seed, today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate(), 'the daily uses the date');

  // Switching mode mid-game ends the Drop game; its score still counts.
  await page.evaluate(() => { window.__gr8.drop.game.score = 77; });
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.locator('.mode[data-mode="classic"]').click();
  assert.match(await page.locator('#card').textContent(), /Starting Classic ends this Drop game/, 'the Menu warns before switching');
  assert.equal(await page.getByRole('button', { name: 'Landing guide' }).count(), 0, 'Drop options hide for Classic');
  await page.getByRole('button', { name: 'New game' }).click();
  assert.equal(await page.evaluate(() => window.__gr8.mode), 'classic');
  assert.equal(await page.locator('#play').isVisible(), true);
  assert.equal(await page.locator('#play-drop').isVisible(), false);
  store = await saved(page);
  assert.equal(store.dropDaily && store.dropDaily.best, 77, 'the abandoned daily score counts as today’s Drop best');
  const pieces = (await drop(page)).pieces;
  await page.waitForTimeout(1200);
  assert.equal((await drop(page)).pieces, pieces, 'the Drop game has stopped');

  // The ghost board in Classic: one round behind, opened from the score strip.
  await page.evaluate(() => { const api = window.__gr8; for (let k = 0; k < 9; k++) { const h = api.hint(); api.place(h.i, h.r, h.c); } });
  await page.locator('#btn-ghost').click();
  await page.getByRole('heading', { name: 'Ghost board' }).waitFor();
  assert.equal(await page.locator('#ghost-board i').count(), 64, 'the ghost board is 8 by 8');
  const ghost = await page.evaluate(() => {
    const g = window.__gr8.game.ghost;
    let filled = 0;
    for (const r of g.shownRows) for (let c = 0; c < 8; c++) filled += (r >> c) & 1;
    return { filled, shown: g.shown };
  });
  assert.equal(await page.locator('#ghost-board i.f').count(), ghost.filled, 'it shows the board from the end of the last round');
  assert.match(await page.locator('#card').textContent(), new RegExp(`Ghost score${ghost.shown.toLocaleString('en-AU')}`));
  await page.screenshot({ path: resolve(shots, 'ghost-desktop.png') });
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#overlay').isVisible(), false, 'Escape closes the ghost board');

  // A reload opens on Classic again, and keeps both modes' bests.
  await page.reload();
  await page.waitForFunction(() => window.__gr8 && window.__gr8.game);
  assert.equal(await page.evaluate(() => window.__gr8.mode), 'classic', 'a reload opens on Classic');
  assert.equal(await page.locator('.mode[data-mode="classic"]').getAttribute('aria-pressed'), 'true');
  store = await saved(page);
  assert.ok(store.dropBest['12'] > 0);

  const c = await calls(page);
  assert.equal(c.sample, 0, 'neither mode invokes the sample function');
  assert.equal(c.use, 0, 'neither mode requests a Claude capability');
  assert.deepEqual(errors, [], 'no console errors');
  await context.close();
}

async function phone(browser) {
  const { context, page, errors } = await open(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await page.locator('.mode[data-mode="drop"]').tap();
  await page.getByRole('button', { name: 'Play', exact: true }).tap();
  assert.equal(await page.evaluate(() => window.__gr8.mode), 'drop');

  // Every well height fits one phone screen, controls in reach.
  for (const h of [8, 12, 16]) {
    await page.evaluate((height) => window.__gr8.play('drop', { height }), h);
    await page.waitForTimeout(150);
    const fit = await page.evaluate(() => {
      const r = (id) => document.getElementById(id).getBoundingClientRect();
      return {
        scrollH: document.documentElement.scrollHeight, scrollW: document.documentElement.scrollWidth, innerW: innerWidth, innerH: innerHeight,
        well: r('dboard'), pad: r('b-drop').bottom, cell: r('dboard').width / 8, readout: r('d-sums').width,
      };
    });
    assert.ok(fit.scrollW <= fit.innerW, `${h} rows: no sideways scroll`);
    assert.ok(fit.scrollH <= fit.innerH + 1, `${h} rows: fits one screen without scrolling (${fit.scrollH} > ${fit.innerH})`);
    assert.ok(fit.pad <= fit.innerH, `${h} rows: the buttons are on screen`);
    assert.ok(fit.cell >= 30, `${h} rows: cells are a usable size (${fit.cell.toFixed(1)}px)`);
    assert.ok(Math.abs(fit.well.height - (fit.well.width / 8) * h - 0) < 14, `${h} rows: the whole well shows`);
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');
    await page.waitForTimeout(250);
    await page.screenshot({ path: resolve(shots, `drop-phone-${h}.png`) });
  }

  // Buttons in thumb reach, by touch.
  await page.evaluate(() => window.__gr8.play('drop', { height: 12 }));
  let d = await drop(page);
  await page.locator('#b-left').tap();
  assert.equal((await drop(page)).cur.c, d.cur.c - 1, 'Left button steers');
  await page.locator('#b-right').tap();
  await page.locator('#b-right').tap();
  assert.equal((await drop(page)).cur.c, d.cur.c + 1, 'Right button steers');
  await page.evaluate(() => { window.__gr8.drop.game.cur = { cells: [[0, 0], [0, 1], [0, 2]], digits: [4, 5, 6], colour: 1, h: 1, w: 3, r: 1, c: 2 }; });
  await page.locator('#b-turn').tap();
  assert.equal((await drop(page)).cur.w, 1, 'Turn button turns');
  await page.locator('#b-swap').tap();
  assert.equal((await drop(page)).swapped, true, 'Swap button swaps');
  const pieces = (await drop(page)).pieces;
  await page.locator('#b-drop').tap();
  await page.waitForTimeout(500);
  assert.equal((await drop(page)).pieces, pieces + 1, 'Drop button drops');

  // Touch on the well, through the browser's real touch pipeline:
  // drag sideways to steer, tap to turn, flick down to drop.
  const cdp = await context.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const well = await page.evaluate(() => { const b = document.getElementById('dboard').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
  const u = well.w / 8;
  await page.evaluate(() => { window.__gr8.drop.game.cur = { cells: [[0, 0]], digits: [3], colour: 1, h: 1, w: 1, r: 1, c: 1 }; });
  const sx = well.x + 2 * u;
  const sy = well.y + well.h / 2;
  await touch('touchStart', sx, sy);
  for (let s = 1; s <= 6; s++) await touch('touchMove', sx + (u * 2.2 * s) / 6, sy);
  await touch('touchEnd');
  assert.equal((await drop(page)).cur.c, 3, 'dragging across the well steers');
  await page.evaluate(() => { window.__gr8.drop.game.cur = { cells: [[0, 0], [0, 1]], digits: [3, 4], colour: 1, h: 1, w: 2, r: 1, c: 3 }; });
  await touch('touchStart', sx, sy);
  await touch('touchEnd');
  assert.equal((await drop(page)).cur.w, 1, 'a tap on the well turns');
  const p2 = (await drop(page)).pieces;
  await touch('touchStart', sx, sy);
  for (let s = 1; s <= 6; s++) await touch('touchMove', sx, sy + (u * 2.4 * s) / 6);
  await touch('touchEnd');
  await page.waitForTimeout(500);
  assert.equal((await drop(page)).pieces, p2 + 1, 'a flick down drops');

  // Straight after raw touch drags, Pause and Menu still answer a tap.
  await touch('touchStart', sx, sy);
  for (let s = 1; s <= 4; s++) await touch('touchMove', sx + (u * 1.2 * s) / 4, sy);
  await touch('touchEnd');
  await page.locator('#btn-pause').tap();
  assert.equal((await drop(page)).paused, true, 'Pause answers a tap after a drag');
  await page.locator('#btn-pause').tap();
  assert.equal((await drop(page)).paused, false, 'and Resume');
  await page.locator('#btn-menu').tap();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#overlay').isVisible(), true, 'Menu opens from a tap after drags');
  await page.screenshot({ path: resolve(shots, 'drop-phone-menu.png') });
  await page.getByRole('button', { name: 'Landing guide' }).tap();
  assert.equal((await drop(page)).guide, false, 'the guide switch works from the Menu');
  await page.getByRole('button', { name: 'Close' }).tap();
  assert.equal(await page.locator('#overlay').isVisible(), false, 'Menu closes');
  assert.equal(page.url().startsWith('file:'), true, 'closing the menu did not follow a link underneath');
  assert.equal(await page.locator('#dboard .cell.trail, #dboard .cell.touch').count(), 0, 'the guide stays off');
  await page.locator('#btn-pause').tap();
  assert.equal((await drop(page)).paused, false, 'Resume after the Menu');

  // Game over on a phone, and a best kept apart for each height.
  await rigFull(page);
  await page.locator('#b-drop').tap();
  await page.getByRole('heading', { name: 'The well is full' }).waitFor({ timeout: 3000 });
  await page.screenshot({ path: resolve(shots, 'drop-phone-gameover.png') });
  const store = await saved(page);
  assert.ok(store.dropBest && store.dropBest['12'] > 0, 'the 12-row best is stored');
  assert.equal(store.best, undefined, 'Classic best is untouched');

  // Back to Classic from the game-over card's Menu, and the ghost board by touch.
  await page.getByRole('button', { name: 'View well' }).tap();
  await page.locator('#btn-menu').tap();
  await page.locator('.mode[data-mode="classic"]').tap();
  await page.getByRole('button', { name: 'New game' }).tap();
  assert.equal(await page.evaluate(() => window.__gr8.mode), 'classic');
  await page.evaluate(() => { const api = window.__gr8; for (let k = 0; k < 6; k++) { const h = api.hint(); api.place(h.i, h.r, h.c); } });
  await page.locator('#btn-ghost').tap();
  await page.getByRole('heading', { name: 'Ghost board' }).waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: resolve(shots, 'ghost-phone.png') });
  await page.getByRole('button', { name: 'Close' }).tap();
  assert.equal(await page.locator('#overlay').isVisible(), false);

  const c = await calls(page);
  assert.equal(c.sample, 0);
  assert.equal(c.use, 0);
  assert.deepEqual(errors, []);
  await context.close();
}

const browser = await chromium.launch();
try {
  await desktop(browser);
  console.log('ok drop desktop: mode picker, keys, fall, turn, swap, guide, pause, magic line, game over, bests per height, daily, mode switch, ghost board');
  await phone(browser);
  console.log('ok drop phone: 8, 12 and 16 rows fit, buttons, touch steer, tap turn, flick drop, taps after drags, menu, game over, ghost board');
  console.log('ok zero Claude calls in Drop and Classic, no console errors');
} finally {
  await browser.close();
}
