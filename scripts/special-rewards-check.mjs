import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdir } from 'node:fs/promises';
import { Run, seededRandom } from '../src/game.js';
import { SPECIAL_REWARDS } from '../src/data.js';
const server = await createServer({ server: { host: '127.0.0.1', port: 5182 } });
await server.listen();
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.route('https://**/*', route=>route.abort());
await page.addInitScript(()=>localStorage.setItem('magodurov:intro-seen:v1','1'));

const errors = [];
page.on('pageerror', error => errors.push(error.message));
// Только тестовая подмена загружаемого модуля: немедленно доходим до победы после открытия обеих реликвий.
await page.route('**/src/game.js*', async route => {
  const response = await route.fetch();
  const source = (await response.text()).replace('this.cleared = 0', "this.cleared = 74; this.defeatedBosses.add('boss-vaitran'); this.defeatedBosses.add('boss-vice-city-duo'); this.randomEvents.offer=()=>false").replace('this.rng = rng;', 'this.hero.attack = 9999; this.hero.speed=4; this.rng = rng;');
  const frozen=source.replace('this.resetCombat();','this.resetCombat(); if(this.floor===76)this.nextHero=this.nextEnemy=10000;');
  await route.fulfill({ response, body: frozen });
});
try {
  await mkdir('outputs/previews', { recursive: true });
  const seeds = new Map();
  for (let seed = 0; seed < 1000 && seeds.size < SPECIAL_REWARDS.length; seed++) {
    const run = new Run('barbarian', seededRandom(seed)); run.cleared=74;run.defeatedBosses.add('boss-vaitran');run.defeatedBosses.add('boss-vice-city-duo'); run.hero.attack=9999;run.hero.speed=4;
    run.startFloor(); run.tick(10);
    const special = run.offers.find(item => item.rarity);
    if (special && !seeds.has(special.id)) seeds.set(special.id, seed);
  }
  for (const [id, seed] of seeds) {
    await page.goto(`http://127.0.0.1:5182/?seed=${seed}`);
    await page.waitForSelector('#loading', { state: 'detached' });
    await page.getByRole('button', { name: 'ИГРАТЬ', exact: false }).click();
    await page.getByRole('button', { name: 'НАЧАТЬ ЗАБЕГ', exact: false }).click();
    await page.waitForSelector('[data-reward]', { timeout: 10000 });
    if (await page.locator('[data-reward]').count() !== 3) throw new Error('Wrong card count');
    if (await page.locator('.rarity-label').count() !== 1) throw new Error('Wrong special count');
    const special = page.locator(`[data-reward="${id}"]`);
    const icon = special.locator('img.item-unique');
    await icon.evaluate(async image => {
      await image.decode();
      if (!image.naturalWidth) throw new Error('Icon failed to load');
      const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
      const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let transparent = false;
      for (let i = 3; i < data.length; i += 4) if (!data[i]) { transparent = true; break; }
      if (!transparent) throw new Error('Special icon has no transparent pixels');
    });
    if (!(await icon.getAttribute('src')).includes(`/art/${id}.png`)) throw new Error(`Wrong icon: ${id}`);
    await page.locator('#app').screenshot({ path: `outputs/previews/reward-${id}.png` });
    const box = await special.boundingBox();
    const textBoxes = await special.locator('.reward-copy').boundingBox();
    if (!textBoxes || textBoxes.y < box.y || textBoxes.y + textBoxes.height > box.y + box.height) throw new Error(`Text outside card: ${id}`);
    await special.click();
    await page.getByRole('heading', { name: 'ЭТАЖ 76' }).waitFor();
    await page.getByRole('button', { name: 'Моя сборка' }).click();
    if (await page.locator('.inventory-list [data-item]').count() !== 1) throw new Error('Item missing in inventory');
    const inventoryIcon = page.locator('.inventory-list img.item-unique');
    await inventoryIcon.evaluate(async image => { await image.decode(); });
    if (!(await inventoryIcon.getAttribute('src')).includes(`/art/${id}.png`)) throw new Error(`Wrong inventory icon: ${id}`);
    if (id === 'folya-blessing') {
      if ((await page.locator('.battle-stat:has([aria-label=Броня]) .battle-stat-value').textContent())!=='25') throw new Error('Folya defense bonus missing');
      if (!(await page.getByRole('dialog').textContent()).includes('Защита: +20')) throw new Error('Folya inventory effect missing');
      await page.locator('#app').screenshot({ path: 'outputs/previews/folya-blessing-details.png' });
    }
  }
  if (seeds.size !== SPECIAL_REWARDS.length || errors.length) throw new Error(JSON.stringify({ seeds: seeds.size, errors }));
  console.log('All special cards render, fit their panels, apply and enter floor 76 without page errors.');
} finally { await browser.close(); await server.close(); }
