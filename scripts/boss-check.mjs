import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdir } from 'node:fs/promises';
const server = await createServer({ server: { host: '127.0.0.1', port: 5184 } });
await server.listen();
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
await page.route('https://**/*', route=>route.abort());
await page.addInitScript(()=>localStorage.setItem('magodurov:intro-seen:v1','1'));

const errors = [], failed = [];
page.on('pageerror', error => errors.push(error.message));
page.on('response', response => { if (response.status() >= 400) failed.push(response.url()); });
let floor = 10;
let dodgeMode = false;
// Тестовая подмена: сразу нужный этаж, первый удар героя завершает бой.
// В проект и сборку эти изменения не попадают; реальные приёмы проверяются unit-тестами.
await page.route('**/src/game.js*', async route => {
  const response = await route.fetch();
  let source = (await response.text()).replace('this.cleared = 0', `this.cleared = ${floor - 1}`);
  if (dodgeMode) source = source.replace('this.rng = rng;', 'this.hero.attack = 1; this.hero.speed = 2.5; this.hero.hp = this.hero.maxHp = 10000; this.rng = rng;');
  else source = source.replace('const hpDamage = hit - absorbed;', 'const hpDamage = fromHero && !dodged ? defender.hp : hit - absorbed;');
  await route.fulfill({ response, body: source });
});
try {
  await mkdir('outputs/previews', { recursive: true });
  for (floor of [10, 20, 30, 40, 50]) {
    await page.goto('http://127.0.0.1:5184/?seed=42');
    await page.waitForSelector('#loading', { state: 'detached' });
    await page.getByRole('button', { name: 'ИГРАТЬ', exact: false }).click();
    await page.getByRole('button', { name: 'НАЧАТЬ ЗАБЕГ', exact: false }).click();
    await page.getByRole('heading', { name: 'Босс преграждает путь' }).waitFor();
    await page.locator('.boss-portrait img').evaluate(async image => {
      await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
      const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let alpha = false; for (let i = 3; i < data.length; i += 4) if (!data[i]) { alpha = true; break; }
      if (!alpha) throw new Error('Boss image lacks transparency');
    });
    const currentName = await page.locator('.boss-intro h2').textContent();
    await page.waitForTimeout(1400);
    if (await page.locator('.boss-intro h2').textContent() !== currentName) throw new Error('Intro advanced without player');
    if (floor <= 40) await page.locator('#app').screenshot({ path: `outputs/previews/boss-${floor}-intro.png` });
    const start = await page.getByRole('button', { name: 'К БОЮ!', exact: false }).boundingBox();
    if (start.y + start.height > 844) throw new Error('Boss start offscreen');
    await page.getByRole('button', { name: 'К БОЮ!', exact: false }).click();
    await page.getByRole('heading', { name: `БОСС · ${floor}` }).waitFor();
    await page.locator('#boss-state').waitFor();
    if (floor <= 40) await page.locator('#app').screenshot({ path: `outputs/previews/boss-${floor}-battle.png` });
    await page.getByRole('heading', { name: 'Босс повержен!' }).waitFor();
    if (await page.locator('.reward-legendary').count() !== 1 || await page.locator('.reward-cursed').count() !== 0 || await page.locator('[data-reward]').count() !== 3) throw new Error('Wrong boss rewards');
    if (floor === 10) await page.locator('#app').screenshot({ path: 'outputs/previews/boss-reward.png' });
    await page.locator('.reward-legendary').click();
    await page.getByRole('heading', { name: `ЭТАЖ ${floor + 1}` }).waitFor();
  }
  for (const size of [{ width: 320, height: 568 }, { width: 360, height: 640 }]) {
    floor = 40; await page.setViewportSize(size);
    await page.goto('http://127.0.0.1:5184/');
    await page.waitForSelector('#loading', { state: 'detached' });
    await page.getByRole('button', { name: 'ИГРАТЬ', exact: false }).click();
    await page.getByRole('button', { name: 'НАЧАТЬ ЗАБЕГ', exact: false }).click();
    const bounds = await page.locator('[data-action=boss-fight]').boundingBox();
    if (bounds.y + bounds.height > size.height || bounds.x < 0) throw new Error('Boss intro does not fit phone');
    if (await page.locator('.boss-intro').evaluate(element => element.scrollHeight > element.clientHeight + 1)) throw new Error('Boss intro clipped');
  }
  floor = 40; dodgeMode = true; await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://127.0.0.1:5184/');
  await page.waitForSelector('#loading', { state: 'detached' });
  await page.getByRole('button', { name: 'ИГРАТЬ', exact: false }).click();
  await page.getByRole('button', { name: 'НАЧАТЬ ЗАБЕГ', exact: false }).click();
  await page.getByRole('button', { name: 'К БОЮ!', exact: false }).click();
  await page.locator('#boss-state').filter({ hasText: 'Следующий удар героя будет пропущен' }).waitFor();
  const beforeDodge = await page.locator('#enemy-hp').textContent();
  await page.locator('#boss-state').filter({ hasText: 'Уворот через 5 ударов героя' }).waitFor();
  const afterDodge = await page.locator('#enemy-hp').textContent();
  if (beforeDodge !== afterDodge) throw new Error('Fifth hit did not preserve boss HP');
  await page.locator('#app').screenshot({ path: 'outputs/previews/boss-hod-kotami-dodge.png' });
  if (errors.length || failed.length) throw new Error(JSON.stringify({ errors, failed }));
  console.log('Five boss encounters, cycle, intro, legendary reward, narrow phones and actual fifth-hit dodge passed.');
} finally { await browser.close(); await server.close(); }
