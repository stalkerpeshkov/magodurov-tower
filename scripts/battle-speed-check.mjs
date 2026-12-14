import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const server = await createServer({ server: { host: '127.0.0.1', port: 5188 } });
await server.listen();
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.route('https://**/*', route=>route.abort());

  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.route('**/src/game.js*', async route => {
    const response = await route.fetch();
    let code = await response.text();
    code = code.replace('this.items = [];', "this.items = ['axe', 'axe'];");
    code = code.replace("this.nextEnemy = this.enemyAbility?.kind === 'ambush' ? 0 : 1 / this.enemy.speed;", 'this.nextEnemy = this.nextHero = 10000;');
    code = code.replace('const target = this.time + seconds;', 'window.__battleSeconds = (window.__battleSeconds ?? 0) + seconds; const target = this.time + seconds;');
    await route.fulfill({ response, body: code });
  });
  await page.goto('http://127.0.0.1:5188/?seed=42');
  await page.waitForSelector('#loading', { state: 'detached' });
  await page.getByRole('button', { name: 'ИГРАТЬ', exact: false }).click();
  if (await page.locator('[data-action=intro-continue]').count()) await page.locator('[data-action=intro-continue]').click();
  await page.getByRole('button', { name: 'НАЧАТЬ ЗАБЕГ', exact: false }).click();
  const speed = page.locator('[data-action=speed]');
  for (const multiplier of [1, 1.5, 2]) {
    assert.equal(await speed.textContent(), `×${multiplier.toLocaleString('ru')}`);
    const before = await page.evaluate(() => ({ simulated: window.__battleSeconds ?? 0, real: performance.now() }));
    await page.waitForTimeout(650);
    const ratio = await page.evaluate(before => (window.__battleSeconds - before.simulated) / ((performance.now() - before.real) / 1000), before);
    assert.ok(Math.abs(ratio - multiplier) < 0.25, `Speed ${multiplier}: measured ${ratio}`);
    await speed.click();
  }
  assert.equal(await speed.textContent(), '×1');
  await speed.click(); await speed.click();
  await page.getByRole('button', { name: 'Приостановить бой' }).click();
  let before = await page.evaluate(() => window.__battleSeconds);
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => window.__battleSeconds), before);
  await page.locator('.pause-overlay [data-action=pause]').click();
  assert.equal(await speed.textContent(), '×2');
  await page.getByRole('button', { name: 'Моя сборка' }).click();
  before = await page.evaluate(() => window.__battleSeconds);
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => window.__battleSeconds), before);
  await page.getByRole('button', { name: 'ВЕРНУТЬСЯ В БОЙ' }).click();
  assert.equal(await speed.textContent(), '×2');
  for (const [width, height] of [[320, 568], [360, 640], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const rects = await page.locator('.battle-top').evaluate(header => [...header.children].map(node => { const { left, right } = node.getBoundingClientRect(); return { left, right }; }));
    assert.ok(rects[0].right < rects[1].left && rects[1].right < rects[2].left, 'Header controls overlap');
    const box = await speed.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width);
  }
  await page.locator('#app').screenshot({ path: 'outputs/previews/battle-speed.png' });
  assert.deepEqual(errors, []);
  console.log('Battle speed: measured ×1/×1.5/×2, cycling without ×3, pause, inventory pause, persistence through renders and three phone sizes passed.');
} finally { await browser.close(); await server.close(); }
