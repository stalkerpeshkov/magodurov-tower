import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { FLOORS } from '../src/data.js';
const added = FLOORS.filter(f => ['arena-miyad-zaki', 'arena-black-abyss'].includes(f.texture));
const server = await createServer({server:{host:'127.0.0.1',port:5202}}); await server.listen();
const browser = await chromium.launch({headless:true});
try {
  const page = await browser.newPage({viewport:{width:390,height:844}});
await page.route('https://**/*', route=>route.abort());
await page.addInitScript(()=>localStorage.setItem('magodurov:intro-seen:v1','1'));

  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  let current=added[0];
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch();const code=(await response.text()).replace('const game = createArena();',"const game = createArena(); window.__game=game; Object.defineProperty(window,'__run',{get:()=>run});");
    await route.fulfill({response,body:code});
  });
  await page.route('**/src/game.js*',async route=>{
    const response=await route.fetch();const code=(await response.text())
      .replace('this.location = this.isBoss ? ALL_FLOORS.find(floor => floor.texture === this.boss.arena) : pick(FLOORS, this.rng);',`this.location = this.isBoss ? ALL_FLOORS.find(floor => floor.texture === this.boss.arena) : FLOORS.find(f=>f.texture==='${current.texture}');`)
      .replace("this.nextEnemy = this.enemyAbility?.kind === 'ambush' ? 0 : 1 / this.enemy.speed;",'this.nextEnemy = this.nextHero = 10000;');
    await route.fulfill({response,body:code});
  });
  for(current of added){
    await page.goto('http://127.0.0.1:5202/?seed=42');await page.waitForSelector('#loading',{state:'detached'});
    await page.locator('[data-action=play]').click();await page.locator('[data-action=hero-prev]').click();await page.locator('[data-action=hero-prev]').click();await page.locator('[data-action=start]').click();
    assert.equal(await page.locator('.floor-heading p').textContent(),current.name);
    const frames=await page.evaluate(()=>{
      const s=window.__game.scene.getScene('Arena');const t=s.battleFloor.texture;
      return {background:s.battleBackground.texture.key,floor:t.key,frame:s.battleFloor.frame.name,height:s.battleFloor.frame.cutHeight,width:t.getSourceImage().width};
    });
    assert.equal(frames.background,current.texture);assert.equal(frames.floor,current.texture);
    assert.equal(frames.frame,'ground');assert.ok(frames.height>100&&frames.width>1000);
    for(const[width,height]of [[320,568],[390,844]]){
      await page.setViewportSize({width,height});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const box=await page.locator('.floor-heading p').boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width);
      await page.locator('#app').screenshot({path:`outputs/previews/${current.texture}-${width}.png`});
    }
    await page.locator('[data-action=pause]').click();await page.locator('.pause-overlay').waitFor();await page.locator('.pause-overlay [data-action=pause]').click();
    await page.evaluate(()=>{const r=window.__run;r.hero.hp=0;r.state='second-chance';r.revive();});
    assert.equal(await page.evaluate(()=>window.__run.location.texture),current.texture);
    await page.evaluate(()=>{const r=window.__run;r.enemy.hp=1;r.nextHero=r.time+.02;r.nextEnemy=r.time+100;});
    await page.locator('[data-reward]').first().waitFor();await page.locator('[data-reward]:not([data-reward=fate-scroll])').first().click();
    await page.locator('[data-action=inventory]').waitFor();
    assert.equal(await page.locator('.floor-heading p').textContent(),current.name);
  }
  assert.deepEqual(errors,[]);console.log('New locations: loaded artwork and ground frames, titles, mobile layouts, pause, revive, rewards and following floors passed.');
}finally{await browser.close();await server.close();}
