import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {ENEMIES,enemiesForFloor} from '../src/data.js';
import {chromium,html,art,bundle} from './reward-offline-harness.mjs';
const newcomers=ENEMIES.filter(x=>x.ability || x.secondSprite), source=bundle.outputFiles[0].text;
const gameAssignment=source.match(/var (\w+) = createArena\(\);/);
assert.ok(gameAssignment,'Game test handle anchor missing');
const code=source.replace(gameAssignment[0],gameAssignment[0]+' window.__enemyGame = '+gameAssignment[1]+';');
const browser=await chromium.launch({headless:true});
await mkdir('outputs/previews',{recursive:true});
try {
 for(const enemy of newcomers) {
  assert.ok(art[enemy.id],'Missing real artwork: '+enemy.id);
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://**/*',route=>route.abort());
  await page.setContent(html,{waitUntil:'domcontentloaded'});
  await page.evaluate(art=>{window.__offlineArt=art;const map=new Map([['magodurov:intro-seen:v1','1']]);Object.defineProperty(window,'localStorage',{value:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}});},art);
  await page.addScriptTag({content:code});await page.locator('#loading').waitFor({state:'detached'});
  const pool=enemiesForFloor(enemy.minFloor),before=pool.slice(0,pool.indexOf(enemy)).reduce((s,x)=>s+(x.weight??1),0),total=pool.reduce((s,x)=>s+(x.weight??1),0);
  await page.evaluate(({floor,ticket})=>{const start=window.__Run.prototype.startFloor;window.__Run.prototype.startFloor=function(...args){this.cleared=floor-1;this.rng=()=>ticket;const result=start.apply(this,args);this.nextHero=this.nextEnemy=100000;window.__enemyRun=this;return result;};},{floor:enemy.minFloor,ticket:(before+(enemy.weight??1)/2)/total});
  await page.locator('[data-action=play]').click();await page.locator('[data-action=start]').click();
  assert.equal(await page.evaluate(()=>window.__enemyRun.enemyId),enemy.id);
  assert.equal(await page.locator('.health-card').nth(1).locator('b').textContent(),enemy.name);
  const image=page.locator('[data-action=enemy-info] img');await image.evaluate(img=>img.decode());
  assert.equal(await image.evaluate(img=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=1;const context=canvas.getContext('2d');context.drawImage(img,0,0);return context.getImageData(0,0,1,1).data[3];}),0);
  const sprite=await page.evaluate(()=>{const s=window.__enemyGame.scene.getScene('Arena').enemySprite,b=s.getBounds();return {key:s.texture.key,left:b.left,right:b.right,uniform:Math.abs(s.scaleX-s.scaleY)<1e-8};});
  assert.equal(sprite.key,enemy.id);assert.ok(sprite.left>=0&&sprite.right<=360&&sprite.uniform,JSON.stringify(sprite));
  for(const [width,height]of [[320,568],[390,844]]) {
   await page.setViewportSize({width,height});await page.waitForTimeout(70);
   const geometry=await page.locator('.health-grid').evaluate(grid=>{const [a,b]=grid.querySelectorAll('.health-card'),portrait=b.querySelector('.hud-portrait').getBoundingClientRect(),nameElement=b.querySelector('b'),range=document.createRange();range.selectNodeContents(nameElement);const name=range.getBoundingClientRect(),bar=b.querySelector('.health-track').getBoundingClientRect();return {separation:name.left-portrait.right,nameBottom:name.bottom,barTop:bar.top,aligned:Math.abs(a.querySelector('.health-track').getBoundingClientRect().top-bar.top)<1};});
   assert.ok(geometry.separation>=2&&geometry.nameBottom<=geometry.barTop+1&&geometry.aligned,JSON.stringify(geometry));
   await page.locator('[data-action=enemy-info]').click();
   const dialog=page.getByRole('dialog',{name:enemy.name});await dialog.waitFor();
   assert.ok(await dialog.evaluate(el=>{const b=el.getBoundingClientRect();return b.left>=0&&b.top>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1;}));
   const time=await page.evaluate(()=>window.__enemyRun.time);await page.waitForTimeout(80);assert.equal(await page.evaluate(()=>window.__enemyRun.time),time);
   await page.keyboard.press('Escape');assert.equal(await page.locator('.enemy-info-overlay').count(),0);assert.equal(await page.locator('.pause-overlay').count(),0);
  }
  await page.locator('[data-action=pause]').click();await page.locator('.pause-overlay [data-action=enemy-info]').click();await page.locator('[data-action=close-enemy-info]').click();
  assert.equal(await page.locator('.pause-overlay').count(),1,'Closing info must preserve an existing pause');
  await page.locator('.pause-overlay [data-action=pause]').click();
  if(enemy.secondSprite) {
   await page.evaluate(()=>{
     const r=window.__enemyRun;
     r.enemy.hp=Math.floor(r.enemy.maxHp/2)+1;
     r.nextHero=0;
   });
   await page.waitForFunction(key=>window.__enemyGame.scene.getScene('Arena').enemySprite.texture.key===key,enemy.secondSprite,{timeout:5000});
   assert.equal(await image.evaluate(img=>img.src===window.__offlineArt['igor-daughter-rage']),true);
   await page.locator('[data-action=enemy-info]').click();
   await page.getByText('Вся в отца',{exact:true}).waitFor();
   await page.locator('[data-action=close-enemy-info]').click();
   await page.locator('#app').screenshot({path:'outputs/previews/new-enemy-'+enemy.secondSprite+'.png'});
   await page.evaluate(()=>{
     const r=window.__enemyRun;
     r.hero.hp=1;
     r.nextHero=100000;
     r.nextEnemy=0;
   });
   await page.locator('[data-action=revive]').click({timeout:7000});
   await page.waitForFunction(key=>window.__enemyGame.scene.getScene('Arena').enemySprite.texture.key===key,enemy.id,{timeout:5000});
  }
  if(enemy.id==='doctor-malakhrenov') {
   await page.evaluate(()=>window.__enemyRun.hero.hp=1);await page.waitForTimeout(80);
   assert.equal(await page.locator('[data-flask-heal]').textContent(),'+30% HP');
   await page.locator('[data-action=use-flask]').click();assert.equal(await page.evaluate(()=>window.__enemyRun.hero.hp),49);
   await page.locator('[data-action=enemy-info]').click();await page.locator('#app').screenshot({path:'outputs/previews/new-enemy-doctor-info.png'});await page.locator('[data-action=close-enemy-info]').click();
  }
  await page.locator('#app').screenshot({path:'outputs/previews/new-enemy-'+enemy.id+'.png'});
  assert.deepEqual(errors,[]);await page.close();console.log(enemy.id+': real transparent sprite, proportional rendering, mobile HUD and paused ability dialog passed.');
 }
} finally {await browser.close();}
