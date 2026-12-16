import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

process.env.VITE_ELEMENT_TEST_BUILD = '1';
const server = await createServer({ server: { host: '127.0.0.1', port: 5199 } });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true,
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(() => localStorage.setItem('magodurov:intro-seen:v1', '1'));
  const open = async query => {
    await page.goto(server.resolvedUrls.local[0] + query);
    await page.waitForSelector('#loading', { state: 'detached' });
  };
  const shot = name => page.screenshot({ path: 'test-results/elements-' + name + '.png' });
  const el = selector => page.locator(selector);
  const reward = el('[data-reward]');
  const frost = el('[data-action=freeze]');
  const panel = el('.element-panel');
  const selection = () => page.evaluate(() => {
    const r = window.secretDebug.run();
    return [r.battleLink, r.activeLink];
  });
  await open('?seed=42');
  await el('.version').waitFor();
  assert.match(await el('.version').innerText(), /0\.5\.1 · ТЕСТ СТИХИЙ/);
  await shot('menu');
  // Normal entry point: no fixture, debug setup, rewards injected or attacks bypassed.
  await el('[data-action=play]').tap();
  await el('[data-action=start]').tap();
  await frost.first().waitFor({ timeout: 25000 });
  assert.equal(await reward.count(), 3);
  const naturalIds = await reward.evaluateAll(cards => cards.map(card => card.dataset.reward));
  await frost.first().tap();
  assert.equal(await frost.getAttribute('aria-pressed'), 'true');
  await frost.tap();
  assert.equal(await frost.count(), 3);
  assert.deepEqual(await reward.evaluateAll(cards => cards.map(card => card.dataset.reward)), naturalIds);
  await frost.nth(1).tap();
  assert.equal(await el('.has-frost [data-reward]').getAttribute('data-reward'), naturalIds[1]);
  await open('?seed=42&element_test=reward');
  await frost.first().waitFor();
  assert.equal(await el('button button').count(), 0);
  assert.equal(await reward.count(), 3);
  assert.equal(await frost.count(), 3);
  assert.equal(await el('[data-reward=elven-bread] .element-tag').textContent(), 'Жизнь');
  assert.equal(await el('[data-reward=hustle-socks] .element-tag').textContent(), 'Молния');
  assert.doesNotMatch(await el('.reward-page').innerText(), /замкн|заморож|с прошлого этажа|[012]\/2/i);
  for (const flake of await frost.all()) {
    const box = await flake.boundingBox();
    assert.ok(box.width >= 44 && box.height >= 44, 'Touch target too small');
  }
  await shot('reward');
  await frost.first().focus();
  await page.keyboard.press('Enter');
  assert.equal(await frost.count(), 1);
  assert.equal(await frost.getAttribute('aria-pressed'), 'true');
  assert.equal(await frost.evaluate(b => b === document.activeElement), true);
  await page.keyboard.press('Space');
  assert.equal(await frost.count(), 3);
  assert.equal(await frost.first().getAttribute('aria-pressed'), 'false');
  assert.equal(await frost.first().evaluate(b => b === document.activeElement), true);
  assert.equal(await page.evaluate(() => window.secretDebug.run().freezesRemaining), 1);
  await frost.nth(1).tap();
  assert.equal(await reward.count(), 3);
  assert.equal(await frost.count(), 1);
  assert.equal(await frost.isEnabled(), true);
  assert.equal(await frost.getAttribute('aria-pressed'), 'true');
  assert.equal(await el('.has-frost [data-reward]').getAttribute('data-reward'), 'hustle-socks');
  assert.deepEqual(await page.evaluate(() => {
    const r = window.secretDebug.run();
    return [r.cleared, r.freezesRemaining, r.availableRerolls, r.items.length];
  }), [7, 0, 2, 6]);
  await shot('frozen');
  await el('[data-reward=elven-bread]').tap();
  await el('[data-action=inventory]').waitFor();
  await frost.waitFor({ timeout: 30000 });
  assert.equal(await frost.isEnabled(), true);
  assert.equal(await frost.getAttribute('aria-pressed'), 'true');
  assert.equal(await reward.count(), 3);
  await shot('returned');
  await el('[data-action=reroll]').tap();
  assert.equal(await el('.has-frost [data-reward]').getAttribute('data-reward'), 'hustle-socks');
  assert.equal(await reward.count(), 3);
  await frost.tap();
  assert.equal(await frost.count(), 0);
  assert.equal(await el('.has-frost').count(), 0);
  assert.equal(await el('[data-reward=hustle-socks]').evaluate(b => b === document.activeElement), true);
  assert.equal(await page.evaluate(() => window.secretDebug.run().freezesRemaining), 0);
  await el('[data-reward=hustle-socks]').tap();
  await el('[data-action=inventory]').tap();
  await panel.waitFor();
  assert.equal(await panel.locator('.element-tag').count(), 3);
  assert.deepEqual(await selection(), ['shield', 'shield']);
  await shot('build');
  await el('[data-link=breath]').tap();
  assert.deepEqual(await selection(), ['shield', 'breath']);
  assert.equal(await panel.locator('[aria-pressed=true]').count(), 1);
  assert.equal(await el('[data-link=breath]').evaluate(b => b === document.activeElement), true);
  await shot('queued');
  for (const [width, height] of [[320,568], [360,640], [390,844]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));
    assert.ok(await el('.inventory-scroll').evaluate(e => e.scrollWidth <= e.clientWidth));
    const footer = await el('.inventory-footer').boundingBox();
    assert.ok(footer.y + footer.height <= height);
  }
  await page.keyboard.press('Escape');
  await reward.first().waitFor({ timeout: 30000 });
  assert.equal(await frost.count(), 0);
  await reward.first().tap();
  await page.waitForFunction(() => window.secretDebug.run().floor === 10);
  assert.deepEqual(await selection(), ['breath', 'breath']);
  assert.deepEqual(errors, []);
  console.log('Element UI: undo + re-freeze, carry + release, reroll, next-battle selection, mobile layout passed.');
} finally {
  await browser?.close();
  await server.close();
}
