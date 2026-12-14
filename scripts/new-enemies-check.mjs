import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {createServer} from 'vite';
import {ENEMIES} from '../src/data.js';
const server=await createServer({server:{host:'127.0.0.1',port:5197}});await server.listen();
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
await page.route('https://**/*', route=>route.abort());
await page.addInitScript(()=>localStorage.setItem('magodurov:intro-seen:v1','1'));
const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let current=ENEMIES.find(e=>e.minFloor);
 await page.route('**/src/main.js*',async route=>{const response=await route.fetch();const code=(await response.text()).replace('const game = createArena();',"const game = createArena(); window.__testGame = game; Object.defineProperty(window, '__run', {get:()=>run});");await route.fulfill({response,body:code});});
 await page.route('**/src/game.js*',async route=>{
  const response=await route.fetch();let code=await response.text();
  code=code.replace('this.cleared = 0;','this.cleared = '+(current.minFloor-1)+';');
  code=code.replace('const template = this.boss ?? enemyForFloor(this.floor, this.rng, this.enemyRarity);',"const template = this.boss ?? enemiesForFloor(this.floor).find(e=>e.id==='"+current.id+"');");
  code=code.replace("this.nextEnemy = this.enemyAbility?.kind === 'ambush' ? 0 : 1 / this.enemy.speed;",'this.nextEnemy = this.nextHero = 10000;');
  await route.fulfill({response,body:code});
 });
 for(current of ENEMIES.filter(e=>e.minFloor && (!process.env.ENEMY_ID || e.id === process.env.ENEMY_ID))){
  await page.goto('http://127.0.0.1:5197/?seed=42');await page.waitForSelector('#loading',{state:'detached'});
  await page.getByRole('button',{name:'ИГРАТЬ',exact:false}).click();await page.getByRole('button',{name:'НАЧАТЬ ЗАБЕГ',exact:false}).click();
  assert.equal(await page.locator('.health-card').nth(1).locator('b').textContent(),current.name);
  assert.equal(await page.locator('.enemy-rarity').count(),current.rarity === 'rare' ? 1 : 0);
  const portrait=page.locator('.health-card').nth(1).locator('img');
  assert.ok((await portrait.getAttribute('src')).includes('/'+current.id+'.png'));
  await portrait.evaluate(async img=>{await img.decode();const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);if(ctx.getImageData(0,0,1,1).data[3]>2)throw new Error('Sprite background is not transparent');});
  for(const[width,height]of [[320,568],[390,844]]){
   await page.setViewportSize({width,height});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const name=await page.locator('.health-card').nth(1).locator('b').boundingBox();const hp=await page.locator('.health-card').nth(1).locator('.health-track').boundingBox();assert.ok(name.y+name.height<=hp.y);
   const heroHp=await page.locator('.health-card').first().locator('.health-track').boundingBox();assert.ok(Math.abs(heroHp.y-hp.y)<1,'Health bars must align even with a long enemy name');
  }
  const geometry=await page.evaluate(()=>{const s=window.__testGame.scene.getScene('Arena').enemySprite;const b=s.getBounds();return{left:b.left,right:b.right,uniform:Math.abs(s.scaleX-s.scaleY)<1e-8};});
  assert.ok(geometry.left>=0&&geometry.right<=360&&geometry.uniform);
  await page.locator('#app').screenshot({path:'outputs/previews/enemy-'+current.id+'.png'});
  await page.evaluate(()=>{const r=window.__run;if(r.enemyAbility?.kind==='last-stand') r.hero.attack=r.enemy.maxHp*2; r.enemy.hp=1;r.nextHero=r.time+0.1;r.nextEnemy=r.time+100;});
  await page.waitForSelector('[data-reward]');
  await page.locator('[data-reward]:not([data-reward=fate-scroll])').first().click();
  await page.getByRole('heading',{name:'ЭТАЖ '+(current.minFloor+1),exact:true}).waitFor();
 }
 assert.deepEqual(errors,[]);console.log('New enemies: transparent art, HUD portraits and long names, proportional rendering, phone layouts, victories, rewards and following floors passed.');
}finally{await browser.close();await server.close();}
