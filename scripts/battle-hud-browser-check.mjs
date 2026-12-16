import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const phase = process.argv.includes('--before') ? 'before' : 'after';
process.env.VITE_ELEMENT_TEST_BUILD = '1';
const server = await createServer({ server: { host: '127.0.0.1', port: 5200 } });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.url().includes('/art/') && response.status() >= 400) errors.push(response.url());
  });
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(() => localStorage.setItem('magodurov:intro-seen:v1', '1'));
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector('#loading', { state: 'detached' });
  assert.equal(await page.locator('.battle-hud-surface').count(), 0);
  await page.goto(server.resolvedUrls.local[0] + '?seed=42&element_test=reward');
  await page.waitForSelector('#loading', { state: 'detached' });

  const app = page.locator('#app');
  const shot = async name => {
    await page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));
    await app.screenshot({ path: `test-results/hud-${phase}-${name}.png` });
  };
  const reward = page.locator('[data-reward]');
  const texture = () => page.evaluate(() => window.secretDebug.run().location.texture);
  const panel = page.locator('.battle-hud-surface');
  const captureBattle = async (floor, name) => {
    await page.locator('#ui[data-screen=battle]').waitFor();
    assert.equal(await page.evaluate(() => window.secretDebug.run().floor), floor);
    await page.locator('.battle-top [data-action=pause]').waitFor();
    // Both decorative layers use the same surface; neither interferes with touch.
    if (phase === 'after') {
      const styling = await panel.evaluateAll(nodes => nodes.map(node => {
        const { top, height } = node.getBoundingClientRect();
        const app = node.closest('#app').getBoundingClientRect();
        const css = getComputedStyle(node);
        return {
          drawsAt: Math.round((top - app.top) / app.height * 640),
          endsAt: Math.round((top + height - app.top) / app.height * 640),
          behindControls: css.zIndex === '-1',
          backgroundImage: css.backgroundImage,
          noPointer: css.pointerEvents === 'none',
          opacity: css.opacity,
          backgroundColor: css.backgroundColor,
          imageRequests: /url\(/i.test(css.backgroundImage),
        };
      }));
      const sameMaterial = {
        behindControls: true, noPointer: true, opacity: '1',
        backgroundColor: 'rgb(27, 16, 38)', imageRequests: false,
        backgroundImage: styling[1].backgroundImage,
      };
      assert.deepEqual(styling, [
        { drawsAt: 0, endsAt: 109, ...sameMaterial },
        { drawsAt: 400, endsAt: 640, ...sameMaterial },
      ]);
    }
    const hud = await page.locator('.combat-bottom').boundingBox();
    const bounds = await app.boundingBox();
    assert.ok(hud.y + hud.height < bounds.y + bounds.height && hud.x >= bounds.x);
    const tip = await page.locator('.battle-tip').innerText();
    await shot(name);
    await page.locator('.battle-top [data-action=pause]').tap();
    await page.locator('.pause-overlay').waitFor();
    await page.locator('.pause-overlay [data-action=pause]').tap();
    await page.locator('[data-action=inventory]').tap();
    await page.locator('.inventory-panel').waitFor();
    await page.locator('.inventory-footer [data-action=close-inventory]').tap();
    assert.equal(await page.locator('.battle-tip').innerText(), tip);
  };

  await page.locator('[data-reward=elven-bread]').tap();
  await captureBattle(8, 'floor8-mobile');
  const floor8 = await texture();
  await reward.first().waitFor({ timeout: 30000 });
  assert.equal(await panel.count(), 0);
  await shot('reward-mobile');
  await reward.first().tap();
  await page.setViewportSize({ width: 390, height: 844 });
  await captureBattle(9, 'floor9-wide');
  const floor9 = await texture();
  await reward.first().waitFor({ timeout: 30000 });
  await reward.first().tap();
  await page.locator('[data-action=boss-fight]').tap();
  await captureBattle(10, 'baron-wide');
  assert.equal(await texture(), 'arena-throne');
  assert.ok(new Set([floor8, floor9, 'arena-throne']).size >= 2, [floor8, floor9].join(' '));
  assert.deepEqual(errors, []);
  console.log(`Battle HUD ${phase}: floor 8 ${floor8}, floor 9 ${floor9}, and Baron Samozvan checked.`);
} finally {
  await browser?.close();
  await server.close();
}
