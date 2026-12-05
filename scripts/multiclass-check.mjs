import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
const server = await createServer({ server: { host: '127.0.0.1', port: 5201 } });
await server.listen();
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({viewport:{width:390,height:844}});
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch();
    const code=(await response.text())
      .replace('const game = createArena();',"const game = createArena(); Object.defineProperty(window,'__run',{get:()=>run});")
      .replace('run = new Run(chosenHero, rng); nextFloor();',"run = new Run(chosenHero, rng); run.state='reward'; run.cleared=1; run.offers=['safety-textbook','axe','armor'].map(id=>REWARD_BY_ID[id]); screen='reward'; render();");
    await route.fulfill({response,body:code});
  });
  await page.route('**/src/game.js*',async route=>{
    const response=await route.fetch(); const code=(await response.text()).replace('this.nextEnemy = 1 / this.enemy.speed;','this.nextEnemy = this.nextHero = 10000;');
    await route.fulfill({response,body:code});
  });
  await page.goto('http://127.0.0.1:5201/?seed=42'); await page.waitForSelector('#loading',{state:'detached'});
  await page.locator('[data-action=play]').click(); await page.locator('[data-action=start]').click();
  const card=page.locator('[data-reward=safety-textbook]');
  assert.match(await card.textContent(),/Мультикласс/);
  assert.equal((await card.textContent()).includes('· ВАРВАР'),false);
  await card.locator('img').evaluate(async img=>{
    await img.decode(); const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
    const ctx=c.getContext('2d');ctx.drawImage(img,0,0);if(ctx.getImageData(0,0,1,1).data[3]>2)throw new Error('Icon must be transparent');
  });
  await page.locator('#app').screenshot({path:'outputs/previews/multiclass-book.png'});
  await card.click();
  for(const id of ['bowel-curse','laser-designator','offensive-shield']){
    await page.locator('[data-action=inventory]').waitFor();
    await page.evaluate(()=>{const r=window.__run;r.rng=()=>0;r.enemy.hp=1;r.nextHero=r.time+.02;r.nextEnemy=r.time+100;});
    await page.locator(`[data-reward=${id}]`).waitFor();
    assert.match(await page.locator('.footnote').textContent(),/Мультикласс/);
    assert.equal(await page.locator('[data-reward=safety-textbook]').count(),0);
    if(id==='bowel-curse') await page.locator('#app').screenshot({path:'outputs/previews/multiclass-foreign-rewards.png'});
    await page.locator(`[data-reward=${id}]`).click();
  }
  assert.equal(await page.evaluate(()=>window.__run.heroId),'barbarian');
  assert.equal(await page.locator('.curse-status').count(),0);
  assert.equal(await page.locator('#critical-progress').count(),0);
  assert.equal(await page.locator('.armor-damage-bonus').count(),0);
  for(const[width,height]of [[320,568],[390,844]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.locator('[data-action=inventory]').click();
    assert.match(await page.locator('.inventory-panel').textContent(),/Все классовые предметы доступны/);
    assert.equal(await page.locator('.inventory-entry').count(),4);
    await page.locator('#app').screenshot({path:`outputs/previews/multiclass-inventory-${width}.png`});
    await page.locator('[data-action=close-inventory]').first().click();
  }
  await page.locator('#app').screenshot({path:'outputs/previews/multiclass-battle.png'});
  assert.deepEqual(errors,[]);
  console.log('Multiclass: book selection, real reward pool, all foreign effects on Barbarian, uniqueness, inventory and mobile layouts passed.');
}finally{await browser.close();await server.close();}
