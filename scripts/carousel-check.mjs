import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdir } from 'node:fs/promises';
const server = await createServer({ server: { host: '127.0.0.1', port: 5183 } });
await server.listen();
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
await page.route('https://**/*', route=>route.abort());
await page.addInitScript(()=>localStorage.setItem('magodurov:intro-seen:v1','1'));

const errors = [];
page.on('pageerror', error => errors.push(error.message));
const expectHero = async id => {
  if (await page.locator('.carousel-card').count() !== 1 || await page.locator('.carousel-card').getAttribute('data-hero') !== id) throw new Error(`Wrong selected hero: ${id}`);
};
try {
  await mkdir('outputs/previews', { recursive: true });
  await page.goto('http://127.0.0.1:5183/');
  await page.waitForSelector('#loading', { state: 'detached' });
  await page.getByRole('button', { name: 'ИГРАТЬ', exact: false }).click();
  await expectHero('barbarian');
  await page.locator('#app').screenshot({ path: 'outputs/previews/hero-carousel-barbarian.png' });
  await page.getByRole('button', { name: 'Следующий герой' }).click(); await expectHero('mage');
  if (await page.locator(':focus').getAttribute('data-action') !== 'hero-next') throw new Error('Arrow lost keyboard focus');
  await page.locator('#app').screenshot({ path: 'outputs/previews/hero-carousel-mage.png' });
  await page.getByRole('button', { name: 'Следующий герой' }).click(); await expectHero('archer');
  await page.getByRole('button', { name: 'Следующий герой' }).click(); await expectHero('succubus');
  await page.getByRole('button', { name: 'Следующий герой' }).click(); await expectHero('barbarian');
  await page.getByRole('button', { name: 'Предыдущий герой' }).click(); await expectHero('succubus');
  await page.getByRole('button', { name: 'Предыдущий герой' }).click(); await expectHero('archer');
  await page.getByRole('button', { name: 'Предыдущий герой' }).click(); await expectHero('mage');
  await page.keyboard.press('ArrowRight'); await expectHero('archer');
  await page.locator('.hero-carousel').focus();
  await page.keyboard.press('ArrowLeft'); await expectHero('mage');
  const touch = await page.context().newCDPSession(page);
  const box = await page.locator('.carousel-card').boundingBox();
  const y = box.y + box.height * 0.4;
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width * 0.8, y }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + box.width * 0.5, y }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + box.width * 0.2, y }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expectHero('archer');
  await page.getByRole('button', { name: 'Предыдущий герой' }).click();
  await page.getByRole('button', { name: 'НАЧАТЬ ЗАБЕГ', exact: false }).click();
  if (await page.locator('#hero-hp').textContent() !== '128 / 128') throw new Error('Wrong hero started');
  await page.getByRole('button', { name: 'Приостановить бой' }).click();
await page.getByRole('button', { name: 'Закончить забег' }).click();
  await page.getByRole('button', { name: 'В ГЛАВНОЕ МЕНЮ' }).click();
  for (const size of [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(size);
    await page.getByRole('button', { name: 'ИГРАТЬ', exact: false }).click();
    const carousel = await page.locator('.hero-carousel').boundingBox(), start = await page.locator('.start').boundingBox();
    if (carousel.y + carousel.height > start.y - 4) throw new Error('Carousel overlaps start');
    for (const selector of ['.carousel-prev', '.carousel-next', '.carousel-card', '.start']) {
      const bounds = await page.locator(selector).boundingBox();
      if (bounds.x < -1 || bounds.y < -1 || bounds.x + bounds.width > size.width + 1 || bounds.y + bounds.height > size.height + 1) throw new Error(`Offscreen: ${selector}`);
    }
    const overflow = await page.locator('.carousel-card').evaluate(card => card.scrollHeight > card.clientHeight + 1);
    if (overflow) throw new Error('Hero card content clipped');
    await page.getByRole('button', { name: 'В главное меню' }).click();
  }
  if (errors.length) throw new Error(JSON.stringify(errors));
  console.log('Carousel: arrows, wraparound, keyboard focus, real touch swipe, correct hero start and four viewport sizes passed.');
} finally { await browser.close(); await server.close(); }
