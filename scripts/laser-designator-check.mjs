import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
const server = await createServer({ server: { host: '127.0.0.1', port: 5200 } });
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
      .replace('run = new Run(chosenHero, rng, telemetry.observe); telemetry.begin(run); nextFloor();', "run = new Run(chosenHero, rng); run.state='reward'; run.cleared=5; run.offers=['laser-designator','axe','armor'].map(id=>REWARD_BY_ID[id]); screen='reward'; render();");
    await route.fulfill({ response, body: code });
  });
  await page.route('**/src/game.js*', async route => {
    const response = await route.fetch();
    const code = (await response.text()).replace("this.nextEnemy = this.enemyAbility?.kind === 'ambush' ? 0 : 1 / this.enemy.speed;", 'this.nextEnemy = this.nextHero = 10000;');
    await route.fulfill({ response, body: code });
  });
  await page.goto('http://127.0.0.1:5200/?seed=42');
  await page.waitForSelector('#loading', { state: 'detached' });
  await page.locator('[data-action=play]').click();
  await page.locator('[data-action=hero-prev]').click();await page.locator('[data-action=hero-prev]').click();
  await page.locator('[data-action=start]').click();
  const card = page.locator('[data-reward=laser-designator]');
  assert.match(await card.textContent(), /РЕДКИЙ · АСТАРИОНЭЛЬ/);
  const art = card.locator('img');
  await art.evaluate(async img => {
    await img.decode();
    const canvas = document.createElement('canvas'); canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0);
    if (ctx.getImageData(0, 0, 1, 1).data[3] > 2) throw new Error('Icon background must be transparent');
  });
  await page.locator('#app').screenshot({path:'outputs/previews/laser-designator-reward.png'});
  await card.click();
  await page.locator('[data-action=inventory]').waitFor();
  assert.equal(await page.locator('#critical-progress').count(), 0);
  assert.equal(await page.evaluate(()=>window.__run.hero.criticalEvery), 3);
  for (const [width,height] of [[320,568],[390,844]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const stats = await page.locator('.battle-stats').boundingBox();
    assert.ok(stats.x >= -1 && stats.x + stats.width <= width + 1, JSON.stringify({stats,width}));
    await page.locator('[data-action=inventory]').click();
    await page.locator('.inventory-entry[data-item=laser-designator]').waitFor();
    assert.match(await page.locator('.inventory-panel').textContent(), /Каждый 3-й · ×3/);
    const hp = await page.evaluate(()=>window.__run.hero.hp);
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(()=>window.__run.hero.hp), hp);
    await page.locator('#app').screenshot({path:`outputs/previews/laser-designator-inventory-${width}.png`});
    await page.locator('[data-action=close-inventory]').first().click();
  }
  await page.locator('#app').screenshot({path:'outputs/previews/laser-designator-battle.png'});
  const hits=await page.evaluate(()=>{
    const r=window.__run;r.enemy.hp=r.enemy.maxHp=1000;r.nextEnemy=10000;
    const events=[];r.strike(true,events);r.strike(true,events);return events.filter(e=>e.type==='hit');
  });
  assert.deepEqual(hits.map(e=>e.critical),[false,false]);
  await page.locator('#app').screenshot({path:'outputs/previews/laser-designator-ready.png'});
  const crit=await page.evaluate(()=>{const events=[];window.__run.strike(true,events);return events[0];});
  assert.ok(crit.critical);assert.equal(crit.damage,hits[0].damage*3);
  await page.locator('[data-action=pause]').click();
  assert.deepEqual(errors, []);
  console.log('Laser designator: Archer reward, transparent icon, third hit x3, no counter, pause, inventory and mobile layouts passed.');
} finally { await browser.close(); await server.close(); }
