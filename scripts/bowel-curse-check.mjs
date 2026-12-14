import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
const server = await createServer({ server: { host: '127.0.0.1', port: 5198 } });
await server.listen();
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.route('https://**/*', route=>route.abort());
await page.addInitScript(()=>localStorage.setItem('magodurov:intro-seen:v1','1'));

  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.route('**/src/main.js*', async route => {
    const response = await route.fetch();
    const code = (await response.text())
      .replace('const game = createArena();', "const game = createArena(); Object.defineProperty(window, '__run', {get:()=>run}); window.__render=render;")
      .replace('run = new Run(chosenHero, rng, telemetry.observe); telemetry.begin(run); nextFloor();', "run = new Run(chosenHero, rng); run.state='reward'; run.offers=['bowel-curse','axe','armor'].map(id=>REWARD_BY_ID[id]); screen='reward'; render();");
    await route.fulfill({ response, body: code });
  });
  await page.route('**/src/game.js*', async route => {
    const response = await route.fetch();
    const code = (await response.text()).replace("this.nextEnemy = this.enemyAbility?.kind === 'ambush' ? 0 : 1 / this.enemy.speed;", 'this.nextEnemy = this.nextHero = 10000;');
    await route.fulfill({ response, body: code });
  });
  await page.goto('http://127.0.0.1:5198/?seed=42');
  await page.waitForSelector('#loading', { state: 'detached' });
  await page.locator('[data-action=play]').click();
  await page.locator('[data-action=hero-next]').click();
  await page.locator('[data-action=start]').click();
  const card = page.locator('[data-reward=bowel-curse]');
  assert.match(await card.textContent(), /РЕДКИЙ · ПРОФЕССОР ПЫХТИН/);
  const art = card.locator('img');
  await art.evaluate(async img => {
    await img.decode();
    const canvas = document.createElement('canvas'); canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0);
    if (ctx.getImageData(0, 0, 1, 1).data[3] > 2) throw new Error('Icon background must be transparent');
  });
  await page.locator('#app').screenshot({path:'outputs/previews/bowel-curse-reward.png'});
  await card.click();
  await page.locator('[data-action=inventory]').waitFor();
  assert.equal(await page.locator('.curse-status').count(), 0);
  assert.equal(await page.evaluate(()=>window.__run.hero.enemyDamageMultiplier), .75);
  for (const [width,height] of [[320,568],[390,844]]) {
    await page.setViewportSize({width,height});
    await page.locator('[data-action=inventory]').click();
    await page.locator('.inventory-entry[data-item=bowel-curse]').waitFor();
    assert.match(await page.locator('.inventory-panel').textContent(), /×0,75/);
    const hp = await page.evaluate(()=>window.__run.hero.hp);
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(()=>window.__run.hero.hp), hp);
    await page.locator('#app').screenshot({path:`outputs/previews/bowel-curse-inventory-${width}.png`});
    await page.locator('[data-action=close-inventory]').first().click();
  }
  await page.locator('#app').screenshot({path:'outputs/previews/bowel-curse-battle.png'});
  await page.locator('[data-action=pause]').click();
  assert.equal(await page.locator('.curse-status').count(), 0);
  assert.deepEqual(errors, []);
  console.log('Curse: Mage reward, transparent icon, effect, no status badge, inventory, pause and 320/390px layouts passed.');
} finally { await browser.close(); await server.close(); }
