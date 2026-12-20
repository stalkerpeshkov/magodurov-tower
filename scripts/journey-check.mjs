import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdir } from 'node:fs/promises';

const server = await createServer({ server: { host: '127.0.0.1', port: 5188 } });
await server.listen();
const browser = await chromium.launch({ headless: true });
const errors = [];
await mkdir('outputs/previews', { recursive: true });
try {
  for (const [hero, boss, priorFloor = 8] of [['barbarian', false], ['mage', false], ['archer', true], ['succubus', false], ['succubus', true, 58], ['mage', true, 98]]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.route('https://**/*', route => route.abort());
    await page.goto('http://127.0.0.1:5188/?seed=42');
    await page.locator('#loading').waitFor({ state: 'detached' });
    await page.locator('[data-action=play]').click();
    assert.equal(await page.locator('.intro-screen button').count(), 1);
    assert.match(await page.locator('.intro-copy').textContent(), /этажи или твоя удача/);
    assert.equal(await page.locator('.intro-screen .small-title,.intro-screen .game-logo').count(), 0);
    for (const [width, height] of [[320, 568], [390, 844]]) {
      await page.setViewportSize({ width, height });
      const fits = await page.locator('.intro-copy').evaluate(el => el.getBoundingClientRect().bottom <= el.parentElement.querySelector('button').getBoundingClientRect().top);
      assert.ok(fits, 'Intro copy overlaps its button');
    }
    if (hero === 'barbarian') await page.locator('#app').screenshot({ path: 'outputs/previews/introduction.png' });
    await page.locator('[data-action=intro-continue]').click();
    await page.reload();
    await page.locator('#loading').waitFor({ state: 'detached' });
    await page.locator('[data-action=play]').click();
    assert.equal(await page.locator('.intro-screen').count(), 0, 'Intro shown again after reload');
    while (await page.locator('.carousel-card').getAttribute('data-hero') !== hero) await page.locator('[data-action=hero-next]').click();
    {
      await page.locator('[data-action=hero-info]').click();
      const expected = {barbarian:/ниже 35%/,mage:/третья атака/,archer:/десяти атак/,succubus:/Вампиризм 6%/};
      assert.match(await page.locator('.hero-info-panel').textContent(), expected[hero]);
      await page.locator('.hero-info-panel img').evaluate(img=>img.decode());
      assert.ok(await page.locator('.hero-info-panel img').evaluate(img=>img.naturalWidth>0));
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('.hero-details-overlay').count(), 0);
    }
    await page.evaluate(async ({boss, priorFloor}) => {
      const { Run } = await import('/src/game.js');
      const startFloor = Run.prototype.startFloor;
      Run.prototype.startFloor = function(...args) {
        if (boss && this.cleared === 0) this.cleared = priorFloor;
        const result = startFloor.apply(this, args);
        this.enemy.hp = 1; this.hero.attack = 100000; this.nextHero = .1;
        window.__journeyRun = this;
        return result;
      };
    }, {boss, priorFloor});
    await page.locator('[data-action=start]').click();
    await page.locator('[data-reward]').first().waitFor();
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.locator('[data-reward]:not([data-reward=fate-scroll])').first().click();
    await page.locator('.ascent-screen').waitFor();
    assert.ok((await page.locator('.ascent-traveller img').getAttribute('src')).includes(hero));
    assert.equal(await page.evaluate(() => window.__journeyRun.time), 0);
    await page.clock.runFor(250);
    if (hero === 'barbarian') await page.locator('#app').screenshot({ path: 'outputs/previews/floor-ascent.png' });
    assert.equal(await page.evaluate(() => window.__journeyRun.time), 0, 'Combat advanced during climb');
    if (boss) await page.evaluate(() => window.dispatchEvent(new Event('game-background')));
    // The frame at exactly 600 ms may run after the timer switches to battle.
    await page.clock.runFor(349);
    assert.equal(await page.locator('#ui').getAttribute('data-screen'), 'ascent');
    assert.equal(await page.evaluate(() => window.__journeyRun.time), 0, 'Combat advanced before the end of ascent');
    await page.clock.runFor(1);
    assert.equal(await page.locator('#ui').getAttribute('data-screen'), boss ? 'boss-intro' : 'battle');
    if (boss) assert.equal(await page.evaluate(() => window.__journeyRun.time), 0);
    if (boss) assert.equal(await page.locator('[data-action=boss-fight]').count(), 1);
    if (priorFloor === 58) { assert.match(await page.locator('.boss-intro').textContent(), /Малыш Вольф/); assert.match(await page.locator('.boss-brief').textContent(), /Вампиризм не работает/); }
    if (priorFloor === 98) { assert.match(await page.locator('.boss-intro').textContent(), /Верховная жрица Фолика/); assert.match(await page.locator('.boss-brief').textContent(), /65%/); }
    await context.close();
  }
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage blocked'); } }));
  await page.goto('http://127.0.0.1:5188/');
  await page.locator('#loading').waitFor({ state: 'detached' });
  await page.locator('[data-action=play]').click();
  await page.locator('[data-action=intro-continue]').click();
  await page.locator('[data-action=menu]').click();
  await page.locator('[data-action=play]').click();
  assert.equal(await page.locator('.intro-screen').count(), 0);
  await context.close();
  assert.deepEqual(errors, []);
  console.log('Journey passed: intro storage/fallback, mobile copy fit, all heroes, 600ms no-combat climb and boss gate.');
} finally { await browser.close(); await server.close(); }
