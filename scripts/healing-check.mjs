import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
const server = await createServer({ server: { host: '127.0.0.1', port: 5189 } });
await server.listen();
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.route('https://**/*', route=>route.abort());
await page.addInitScript(()=>localStorage.setItem('magodurov:intro-seen:v1','1'));

  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.route('**/src/game.js*', async route => {
    const response = await route.fetch(); let code = await response.text();
    code = code.replace('this.rng = rng;', 'this.hero.maxHp = 600; this.hero.hp = 100; this.rng = rng;');
    code = code.replace("this.state = this.isBoss ? 'boss-intro' : 'battle';", "this.nextHero = this.nextEnemy = 1000; if (!this.items.length) { this.state = 'reward'; this.offers = [REWARDS.find(r => r.id === 'potion'), REWARDS.find(r => r.id === 'feast'), SPECIAL_REWARDS.find(r => r.id === 'second-heart')]; } else { this.state = 'battle'; }");
    await route.fulfill({ response, body: code });
  });
  for (const [id, amount, maxHp] of [['potion', 120, 600], ['feast', 180, 600], ['second-heart', 198, 660]]) {
    await page.goto('http://127.0.0.1:5189/?seed=42');
    await page.waitForSelector('#loading', { state: 'detached' });
    await page.getByRole('button', { name: 'ИГРАТЬ', exact: false }).click();
    await page.getByRole('button', { name: 'НАЧАТЬ ЗАБЕГ', exact: false }).click();
    assert.match(await page.locator(`[data-reward=${id}] strong`).textContent(), new RegExp(`лечение ${amount} HP`));
    for (const [width, height] of [[320, 568], [360, 640], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const last = await page.locator('.reward-card').last().boundingBox();
      const footer = await page.locator('.reroll-button').boundingBox();
      const health = await page.locator('.reward-health').boundingBox();
      const first = await page.locator('.reward-card').first().boundingBox();
      await page.locator('#app').screenshot({ path: 'outputs/previews/healing-rewards.png' });
      assert.ok(health.y + health.height <= first.y && last.y + last.height <= footer.y && footer.y + footer.height <= height, `Reward text overflows: ${JSON.stringify({ width, height, last, footer })}`);
    }
    if (id === 'potion') await page.locator('#app').screenshot({ path: 'outputs/previews/healing-rewards.png' });
    await page.locator(`[data-reward=${id}]`).click();
    assert.equal(await page.locator('#hero-hp').textContent(), `${100 + amount} / ${maxHp}`);
    await page.getByRole('button', { name: 'Моя сборка' }).click();
    assert.match(await page.getByRole('dialog').textContent(), new RegExp(`Всего восстановлено: ${amount} HP`));
    if (id === 'second-heart') await page.locator('#app').screenshot({ path: 'outputs/previews/healing-details.png' });
  }
  assert.deepEqual(errors, []);
  console.log('Healing: all three reward previews, HP after selection, actual healing in inventory and three phone sizes passed.');
} finally { await browser.close(); await server.close(); }
