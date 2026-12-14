import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { CHARACTER_IDS, ENVIRONMENT_IDS } from '../src/art.js';
import { Run, seededRandom } from '../src/game.js';
const server = await createServer({ server: { host: '127.0.0.1', port: 5181 } });
await server.listen();
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
const errors = [], failed = [];
page.on('pageerror', error => errors.push(error.message));
page.on('response', response => { if (response.status() >= 400) failed.push(`${response.status()} ${response.url()}`); });
try {
  await mkdir('outputs/previews', { recursive: true });
  await page.route('https://**/*',r=>r.abort());
  await page.goto('http://127.0.0.1:5181/');
  await page.waitForSelector('#loading', { state: 'detached' });
  const manifest = JSON.parse(await readFile('outputs/ART_PROMPTS.json', 'utf8').catch(error=>{
    if (error.code!=='ENOENT') throw error;
    return '{"assets":[]}';
  }));
  for(const id of [...CHARACTER_IDS,...ENVIRONMENT_IDS]){
    if(!manifest.assets.some(a=>a.id===id)) manifest.assets.push({id,transparent:CHARACTER_IDS.includes(id)});
  }
  const report = await page.evaluate(async assets => {
    return Promise.all(assets.map(async asset => {
      const image = new Image(); image.src = `/art/${asset.id}.png`; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
      const context = canvas.getContext('2d', { willReadFrequently: true }); context.drawImage(image, 0, 0);
      const data = context.getImageData(0, 0, image.width, image.height).data;
      let transparent = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] === 0) transparent++;
      if (asset.transparent && !transparent) throw new Error(`No transparency: ${asset.id}`);
      return { id: asset.id, width: image.width, height: image.height, transparentPixels: transparent };
    }));
  }, manifest.assets);
  await page.locator('#app').screenshot({ path: 'outputs/previews/menu.png' });
  await page.getByRole('button', { name: 'ИГРАТЬ', exact: false }).click();
  await page.locator('[data-action=intro-continue]').click();
  await page.locator('#app').screenshot({ path: 'outputs/previews/hero-selection.png' });
  const cards = await page.locator('.hero-carousel').boundingBox();
  const start = await page.locator('.start').boundingBox();
  if (cards.y + cards.height > start.y - 4) throw new Error('Hero cards overlap start');
  const seeds = new Map();
  for (let seed = 0; seed < 100; seed++) {
    const run = new Run('barbarian', seededRandom(seed)); run.startFloor();
    if (!seeds.has(run.location.texture)) seeds.set(run.location.texture, seed);
  }
  for (const [texture, seed] of seeds) {
    await page.goto(`http://127.0.0.1:5181/?seed=${seed}`);
    await page.waitForSelector('#loading', { state: 'detached' });
    await page.getByRole('button', { name: 'ИГРАТЬ', exact: false }).click();
    if (texture === 'arena-catacombs') await page.getByRole('button', { name: 'Следующий герой' }).click();
    await page.getByRole('button', { name: 'НАЧАТЬ ЗАБЕГ', exact: false }).click();
    await page.waitForTimeout(700);
    await page.locator('#app').screenshot({ path: `outputs/previews/${texture}.png` });
  }
  await writeFile('outputs/ART_CHECK.json', JSON.stringify({ assets: report, errors, failed, result: 'All generated images decode; transparent assets have alpha; all available arenas render; hero cards do not overlap start.' }, null, 2));
  if (errors.length || failed.length) throw new Error(JSON.stringify({ errors, failed }));
  console.log(`Art checks passed: ${report.length} assets, ${seeds.size} arenas, no page errors or failed resources.`);
} finally { await browser.close(); await server.close(); }
