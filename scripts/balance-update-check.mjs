import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
const server = await createServer({ server: { host: '127.0.0.1', port: 5190 } });
await server.listen();
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.route('https://**/*', route=>route.abort());
await page.addInitScript(()=>localStorage.setItem('magodurov:intro-seen:v1','1'));

  const errors = []; page.on('pageerror', e => errors.push(e.message));
  let mode = 'heart';
  await page.route('**/src/game.js*', async route => {
    const response = await route.fetch(); let code = await response.text();
    code = code.replace('this.rng = rng;', 'this.hero.hp = 50; this.rng = rng;');
    if (mode === 'folya-once') code = code.replace('this.items = [];', "this.items = ['folya-blessing']; this.hero.defense += 20;");
    code = code.replace("this.state = this.isBoss ? 'boss-intro' : 'battle';", `this.nextHero = this.nextEnemy = 10000; if (!this.items.length) { this.state = 'reward'; this.offers = [${JSON.stringify(mode)}, 'axe', 'boots'].map(id => [...REWARDS, ...SPECIAL_REWARDS].find(item => item.id === id)); } else this.state = 'battle';`);
    await route.fulfill({ response, body: code });
  });
  for (const [id, hp, defense] of [['heart', '80 / 158', '3'], ['potion', '95 / 128', '4'], ['paladin-shield', '50 / 128', '7,4'], ['pretenders-relic', '50 / 128', '3'], ['folya-blessing', '50 / 128', '23'], ['folya-once', '50 / 128', '23']]) {
    mode = id;
    await page.goto('http://127.0.0.1:5190/?seed=42');
    await page.waitForSelector('#loading', { state: 'detached' });
    await page.getByRole('button', { name: 'ИГРАТЬ', exact: false }).click();
    await page.getByRole('button', { name: 'Следующий герой' }).click();
    assert.match(await page.locator('.stats').textContent(), /128/);
    await page.getByRole('button', { name: 'НАЧАТЬ ЗАБЕГ', exact: false }).click();
    if (id !== 'folya-once') {
      for (const [width, height] of [[320,568], [360,640], [390,844]]) {
        await page.setViewportSize({width,height});
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const card = await page.locator(`[data-reward=${id}]`).boundingBox();
        const copy = await page.locator(`[data-reward=${id}] .reward-copy`).boundingBox();
        assert.ok(copy.y >= card.y && copy.y + copy.height <= card.y + card.height, `${id}: text outside card`);
      }
      if (id === 'potion') assert.match(await page.locator('[data-reward=potion]').textContent(), /\+1 к защите/);
      await page.locator(`[data-reward=${id}]`).click();
    }
    assert.equal(await page.locator('#hero-hp').textContent(), hp);
    assert.equal(await page.locator('.battle-stat:has([aria-label=Броня]) .battle-stat-value').textContent(),defense);
    await page.getByRole('button', { name: 'Моя сборка' }).click();
    if (id === 'folya-once') {
      assert.match(await page.getByRole('dialog').textContent(), /КОПИЙ: 1 \/ 1/);
      assert.match(await page.getByRole('dialog').textContent(), /Защита: \+20/);
      await page.locator('#app').screenshot({path:'outputs/previews/folya-once-stacks.png'});
    }
    if (id === 'paladin-shield') await page.locator('#app').screenshot({path:'outputs/previews/paladin-rebalanced.png'});
  }
  assert.deepEqual(errors, []);
  console.log('Balance update: Mage stats, all changed cards on three phone sizes, reward effects, inventory descriptions and Folya unique display passed.');
} finally { await browser.close(); await server.close(); }
