import { chromium, html, art, bundle } from './reward-offline-harness.mjs';
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.setContent(html,{waitUntil:'domcontentloaded'});
 await page.evaluate(art=>{window.__offlineArt=art;const store=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}})},art);
 await page.addScriptTag({content:bundle.outputFiles[0].text});await page.locator('#loading').waitFor({state:'detached'});
 assert.ok((await page.locator('.version').textContent()).includes(JSON.parse(await readFile('package.json','utf8')).version));
 await page.locator('[data-action=play]').click();await page.locator('[data-action=intro-continue]').click();
 await page.evaluate(()=>{const start=window.__Run.prototype.startFloor;window.__Run.prototype.startFloor=function(...args){const r=start.apply(this,args);this.nextHero=this.nextEnemy=10000;window.__flaskRun=this;return r;};});
 await page.clock.install();await page.clock.pauseAt(new Date(Date.now()+1000));await page.locator('[data-action=start]').click();
 const button=page.locator('[data-action=use-flask]');
 assert.equal(await page.locator('.battle-status').count(),0);assert.equal(await page.getByRole('button',{name:'Моя сборка',exact:true}).count(),1);assert.ok(await page.locator('.battle-tip').isVisible());
 assert.equal(await button.isEnabled(),false);assert.equal(await button.locator('[data-flask-count]').textContent(),'1/2');
 const image=button.locator('img');await image.evaluate(el=>el.decode());
 assert.equal(await image.evaluate(el=>{const c=document.createElement('canvas');c.width=c.height=1;const ctx=c.getContext('2d');ctx.drawImage(el,0,0);return ctx.getImageData(0,0,1,1).data[3];}),0);
 await page.evaluate(()=>window.__flaskRun.hero.hp=20);await page.clock.runFor(50);
 await button.click();assert.equal(await page.locator('#hero-hp').textContent(),'140 / 160');assert.equal(await button.locator('[data-flask-count]').textContent(),'0/2');
 await page.evaluate(()=>{const r=window.__flaskRun;for(let i=0;i<2;i++){r.state='reward';r.offers=[window.__rewards['sturdy-flask']];r.chooseReward('sturdy-flask');}r.state='battle';r.hero.hp=1;});await page.clock.runFor(50);
 await page.locator('[data-action=pause]').click();
 await button.dispatchEvent('click');assert.equal(await page.evaluate(()=>window.__flaskRun.consumables['sturdy-flask']),2);
 await page.locator('.pause-overlay [data-action=pause]').click();await page.locator('[data-action=inventory]').click();
 await button.dispatchEvent('click');assert.equal(await page.evaluate(()=>window.__flaskRun.hero.hp),1);
 assert.equal(await page.getByRole('dialog',{name:'Моя сборка'}).count(),1);const inventory=await page.locator('[data-consumable=sturdy-flask]').textContent();assert.match(inventory,/В ЗАПАСЕ: 2 \/ 2/);assert.match(inventory,/Использовано: 1/);
 await mkdir('outputs/previews',{recursive:true});await page.locator('#app').screenshot({path:'outputs/previews/flask-inventory.png'});
 await page.locator('[data-action=close-inventory]').first().click();
 for(const [width,height]of [[320,568],[360,640],[390,844]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(150);await page.clock.runFor(100);
   const boxes=await page.locator('.battle-action-row').evaluate(row=>{const b=row.querySelector('[data-action=use-flask]').getBoundingClientRect(),s=row.querySelector('[data-action=inventory]').getBoundingClientRect(),r=row.getBoundingClientRect();return {left:s.left,statusRight:s.right,buttonLeft:b.left,right:b.right,rowRight:r.right,height:b.height};});
   assert.ok(boxes.statusRight<boxes.buttonLeft&&boxes.right<=boxes.rowRight&&boxes.left>=0,JSON.stringify(boxes));
   const stats=await page.locator('.battle-stats').evaluate(row=>{
     const texts=[...row.querySelectorAll('.battle-stat-value')].map(n=>n.getBoundingClientRect());
     const icons=[...row.querySelectorAll('.battle-stat-icon')].map(n=>n.getBoundingClientRect());
     const rowBox=row.getBoundingClientRect(), center=r=>(r.top+r.bottom)/2;
     return { aligned:texts.length===4&&texts.every(r=>Math.abs(r.bottom-texts[0].bottom)<.5), icons:icons.length===3&&icons.every((r,i)=>Math.abs(center(r)-center(texts[i]))<.5&&Math.abs(r.width-icons[0].width)<.5), fits:texts.every(r=>r.left>=rowBox.left&&r.right<=rowBox.right)&&texts.slice(1).every((r,i)=>r.left>=texts[i].right) };
   });
   assert.deepEqual(stats,{aligned:true,icons:true,fits:true},'Battle stats align without overlaps on mobile');
 }
 await page.locator('#app').screenshot({path:'outputs/previews/flask-battle.png'});
 await button.click();assert.equal(await button.locator('[data-flask-count]').textContent(),'1/2');assert.equal(await page.locator('#hero-hp').textContent(),'121 / 160');
 await button.click();assert.equal(await button.isEnabled(),false);assert.equal(await page.locator('#hero-hp').textContent(),'160 / 160');assert.equal(await button.locator('[data-flask-count]').textContent(),'0/2');
 await page.evaluate(()=>{const r=window.__flaskRun;r.hero.hp=30;r.enemy.hp=1;r.hero.attack=99999;r.nextHero=r.time+.01;r.consumables['sturdy-flask']=1;const complete=r.completeFloor.bind(r);r.completeFloor=function(...args){complete(...args);this.offers=['sturdy-flask','heart','potion'].map(id=>window.__rewards[id]);};});
 await page.clock.runFor(1000);await page.locator('[data-reward=sturdy-flask]').waitFor();
 for(const [width,height]of [[320,568],[390,844]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(150);await page.clock.runFor(100);
   const fits=await page.locator('[data-reward=sturdy-flask]').evaluate(b=>{const r=b.getBoundingClientRect(),t=b.querySelector('.reward-copy').getBoundingClientRect();return t.bottom<=r.bottom&&t.right<=r.right;});assert.ok(fits);
 }
 await page.locator('#app').screenshot({path:'outputs/previews/flask-reward.png'});
 await page.locator('[data-reward=sturdy-flask]').click();assert.equal(await page.evaluate(()=>window.__flaskRun.hero.hp),30);assert.equal(await page.evaluate(()=>window.__flaskRun.consumables['sturdy-flask']),2);
 assert.deepEqual(errors,[]);console.log('Flask: starting dose, 75% healing, two-dose capacity, no use on pause/inventory, reward refill without healing, transparent icon and mobile layout passed.');
}finally{await browser.close();}
