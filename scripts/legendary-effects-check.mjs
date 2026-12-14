import { chromium } from '@playwright/test';
import { createServer } from 'vite';
const server = await createServer({ server: { host: '127.0.0.1', port: 5185 } });
await server.listen();
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
await page.route('https://**/*', route=>route.abort());
await page.addInitScript(()=>localStorage.setItem('magodurov:intro-seen:v1','1'));

const errors = []; page.on('pageerror', error => errors.push(error.message));
let scenario = 'vampire';
await page.route('**/src/game.js*', async route => {
  const response = await route.fetch();
  let code = await response.text();
  const settings = {
    vampire: 'this.hero.lifeStealRate = 0.1; this.hero.hp = 100; this.hero.attack = 20; this.hero.speed = 1;',
    double: 'this.hero.hitsPerAttack = 2; this.hero.attack = 10; this.hero.speed = 1;',
    mask: 'this.hero.evadeEvery = 5; this.hero.attack = 1;',
  };
  code = code.replace('this.rng = rng;', settings[scenario] + ' this.rng = rng;');
  code = code.replace("this.state = this.isBoss ? 'boss-intro' : 'battle';", `${scenario === 'mask' ? 'this.nextHero = 100; this.enemy.attack = 10; this.enemy.speed = 2.5; this.nextEnemy = 0.4;' : 'this.nextEnemy = 100;'} this.enemy.defense = 0; this.enemy.hp = this.enemy.maxHp = ${scenario === 'double' ? 100 : 10000}; this.state = 'battle';`);
  await route.fulfill({ response, body: code });
});
try {
  for (scenario of ['vampire', 'double', 'mask']) {
    await page.goto('http://127.0.0.1:5185/?seed=42');
    await page.waitForSelector('#loading', { state: 'detached' });
    await page.getByRole('button', { name: 'ИГРАТЬ', exact: false }).click();
    await page.getByRole('button', { name: 'НАЧАТЬ ЗАБЕГ', exact: false }).click();
    if (scenario === 'vampire') await page.locator('#hero-hp').filter({ hasText: /^102 \/ 160$/ }).waitFor();
    if (scenario === 'double') await page.locator('#enemy-hp').filter({ hasText: /^80 \/ 100$/ }).waitFor();
    if (scenario === 'mask') {
      await page.locator('#hero-hp').filter({ hasText: /^140 \/ 160$/ }).waitFor();
      await page.waitForTimeout(450);
      if (await page.locator('#hero-hp').textContent() !== '140 / 160') throw new Error('Fifth enemy hit was not negated');
    }
    await page.locator('#app').screenshot({ path: `outputs/previews/legend-effect-${scenario}.png` });
  }
  if (errors.length) throw new Error(JSON.stringify(errors));
  console.log('Vampirism healing, two-hit rendering and Vidocq reflection passed in browser.');
} finally { await browser.close(); await server.close(); }
