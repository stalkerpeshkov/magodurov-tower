import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdir } from 'node:fs/promises';
const server = await createServer({ server: { host: '127.0.0.1', port: 5186 } });
await server.listen();
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
await page.route('https://**/*', route=>route.abort());
await page.addInitScript(()=>localStorage.setItem('magodurov:intro-seen:v1','1'));

const errors = [];
page.on('pageerror', error => errors.push(error.message));
let floor = 1;
// Только тестовая подмена: нужный этаж и смертельная первая атака противника.
await page.route('**/src/game.js*', async route => {
  const response = await route.fetch();
  const source = (await response.text()).replace('this.cleared = 0', `this.cleared = ${floor - 1}`)
    .replace('const hpDamage = hit - absorbed;', 'const hpDamage = !fromHero ? defender.hp : hit - absorbed;');
  await route.fulfill({ response, body: source });
});
const enter = async () => {
  await page.goto('http://127.0.0.1:5186/?seed=2');
  await page.waitForSelector('#loading', { state: 'detached' });
  await page.getByRole('button', { name: 'ИГРАТЬ', exact: false }).click();
  await page.getByRole('button', { name: 'НАЧАТЬ ЗАБЕГ', exact: false }).click();
};
try {
  await mkdir('outputs/previews', { recursive: true });
  await enter();
  const enemyName = await page.locator('.health-card').nth(1).locator('b').textContent();
  const enemyMax = (await page.locator('#enemy-hp').textContent()).split(' / ')[1];
  await page.getByRole('heading', { name: 'Обмануть смерть?' }).waitFor();
  await page.waitForTimeout(900);
  await page.getByRole('heading', { name: 'Обмануть смерть?' }).waitFor();
  await page.locator('#app').screenshot({ path: 'outputs/previews/second-chance.png' });
  for (const size of [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    for (const selector of ['[data-action=revive]', '[data-action=accept-death]']) {
      const box = await page.locator(selector).boundingBox();
      if (box.x < 0 || box.y < 0 || box.x + box.width > size.width + 1 || box.y + box.height > size.height + 1) throw new Error(`Offscreen second-chance button: ${selector}`);
    }
    if (await page.locator('.second-chance').evaluate(element => element.scrollHeight > element.clientHeight + 1)) throw new Error('Second chance panel clips');
  }
  await page.getByRole('button', { name: 'ПРОДОЛЖИТЬ ПУТЬ' }).click();
  await page.getByRole('heading', { name: 'ЭТАЖ 1' }).waitFor();
  if (await page.locator('#hero-hp').textContent() !== '160 / 160') throw new Error('Hero not fully healed');
  if (await page.locator('#enemy-hp').textContent() !== `${enemyMax} / ${enemyMax}`) throw new Error('Enemy not fully healed');
  if (await page.locator('.health-card').nth(1).locator('b').textContent() !== enemyName) throw new Error('Enemy changed');
  await page.getByRole('heading', { name: 'Башня оказалась выше.' }).waitFor();
  if (await page.locator('[data-action=revive]').count() !== 0) throw new Error('Second revive offered');
  if (await page.locator('.result>strong').textContent() !== '0') throw new Error('Uncleared floor counted');
  await page.getByRole('button', { name: 'ЕЩЁ ЗАБЕГ', exact: false }).click();
  await page.getByRole('heading', { name: 'Обмануть смерть?' }).waitFor();
  await page.getByRole('button', { name: 'ПРИЗНАТЬ ПОРАЖЕНИЕ' }).click();
  await page.getByRole('heading', { name: 'Башня оказалась выше.' }).waitFor();

  floor = 30; await enter();
  const bossName = await page.locator('.boss-intro h2').textContent();
  const stats = await page.locator('.boss-brief>span').textContent();
  await page.getByRole('button', { name: 'К БОЮ!', exact: false }).click();
  await page.getByRole('heading', { name: 'Обмануть смерть?' }).waitFor();
  await page.getByRole('button', { name: 'ПРОДОЛЖИТЬ ПУТЬ' }).click();
  await page.getByRole('heading', { name: 'Босс преграждает путь' }).waitFor();
  if (await page.locator('.boss-intro h2').textContent() !== bossName || await page.locator('.boss-brief>span').textContent() !== stats) throw new Error('Boss retry changed the encounter');
  await page.getByRole('button', { name: 'К БОЮ!', exact: false }).click();
  await page.getByRole('heading', { name: 'Башня оказалась выше.' }).waitFor();
  if (await page.locator('.result>strong').textContent() !== '29') throw new Error('Boss loss counted as victory');
  if (errors.length) throw new Error(JSON.stringify(errors));
  console.log('Second chance: stopped battle, same enemy/floor, full HP, final death, decline, fresh run, boss retry and three phone sizes passed.');
} finally { await browser.close(); await server.close(); }
