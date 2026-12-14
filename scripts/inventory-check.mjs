import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {createServer} from 'vite';
import {ALL_REWARDS, REWARD_BY_ID} from '../src/data.js';
import {inventoryStacks,stackDescription} from '../src/inventory.js';
assert.deepEqual(inventoryStacks(['axe','heart','axe']).map(({item,count})=>[item.id,count]),[['axe',2],['heart',1]]);
assert.deepEqual(stackDescription(REWARD_BY_ID['counts-gift'],2),['Вампиризм: 13%']);
const server=await createServer({server:{host:'127.0.0.1',port:5187}});await server.listen();
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
await page.route('https://**/*', route=>route.abort());
await page.addInitScript(()=>localStorage.setItem('magodurov:intro-seen:v1','1'));

 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const items=[...ALL_REWARDS.map(r=>r.id),'counts-gift',...Array(95).fill('axe')];
 let empty=false;
 await page.route('**/src/game.js*',async route=>{
  const response=await route.fetch();let code=await response.text();
  code=code.replace('this.items = [];','this.items = '+JSON.stringify(empty?[]:items)+';');
  code=code.replace('this.rng = rng;','this.hero.maxHp = 1000; this.hero.hp = 800; this.rng = rng;');
  code=code.replace("this.nextEnemy = this.enemyAbility?.kind === 'ambush' ? 0 : 1 / this.enemy.speed;",'this.nextEnemy = 1; this.nextHero = 10000; this.enemy.attack = 6;');
  code=code.replace('const target = this.time + seconds;','window.__battleSeconds = (window.__battleSeconds ?? 0) + seconds; const target = this.time + seconds;');
  await route.fulfill({response,body:code});
 });
 async function enter(){await page.goto('http://127.0.0.1:5187/?seed=42');await page.waitForSelector('#loading',{state:'detached'});await page.getByRole('button',{name:'ИГРАТЬ',exact:false}).click();await page.getByRole('button',{name:'НАЧАТЬ ЗАБЕГ',exact:false}).click();}
 await enter();
 assert.equal(await page.locator('[data-item]').count(),0);
 await page.getByRole('button',{name:'Моя сборка'}).click();
 const panel=page.getByRole('dialog');await panel.waitFor();
 assert.equal(await panel.locator('[data-item]').count(),ALL_REWARDS.filter(r=>!r.consumable).length);
 assert.match(await panel.locator('[data-item=axe]').textContent(),/КОПИЙ: 96/);
 assert.match(await panel.locator('[data-item=folya-blessing]').textContent(),/КОПИЙ: 1 \/ 1/);
 assert.match(await panel.locator('[data-item=counts-gift]').textContent(),/Вампиризм: 13%/);
 assert.match(await panel.locator('[data-item=cat-in-bag]').textContent(),/Неизвестный эффект/);
 assert.match(await panel.locator('.inventory-stats').textContent(),/800 \/ 1000/);
 const before=await page.evaluate(()=>window.__battleSeconds??0);
 await page.waitForTimeout(1100);assert.equal(await page.evaluate(()=>window.__battleSeconds??0),before);
 await page.keyboard.press('Shift+Tab');assert.equal(await page.locator(':focus').textContent(),'ВЕРНУТЬСЯ В БОЙ');
 await page.keyboard.press('Tab');assert.equal(await page.locator(':focus').getAttribute('aria-label'),'Закрыть сборку');
 for(const[width,height]of [[320,568],[360,640],[390,844],[1280,800]]){
  await page.setViewportSize({width,height});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const box=await panel.boundingBox();assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=width+1&&box.y+box.height<=height+1);
  assert.ok(await page.locator('.inventory-scroll').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await panel.locator('[data-item=coward-armor]').scrollIntoViewIfNeeded();
  assert.ok(await page.locator('.inventory-scroll').evaluate(n=>n.scrollTop>0));
  const close=await page.getByRole('button',{name:'ВЕРНУТЬСЯ В БОЙ'}).boundingBox();assert.ok(close.y+close.height<=height);
 }
 await page.setViewportSize({width:390,height:844});
 await page.locator('.inventory-scroll').evaluate(n=>{n.scrollTop=0;});
 await page.locator('#app').screenshot({path:'outputs/previews/inventory-screen-top.png'});
 await panel.locator('[data-item=folya-blessing]').scrollIntoViewIfNeeded();
 await page.locator('#app').screenshot({path:'outputs/previews/inventory-screen-items.png'});
 await page.keyboard.press('Escape');assert.equal(await page.getByRole('dialog').count(),0);
 assert.equal(await page.locator(':focus').getAttribute('data-action'),'inventory');
 await page.waitForFunction(t=>window.__battleSeconds>t,before);
 empty=true;await enter();await page.getByRole('button',{name:'Моя сборка'}).click();
 assert.match(await panel.textContent(),/Награды появятся после первой победы/);
 await page.getByRole('button',{name:'ВЕРНУТЬСЯ В БОЙ'}).click();
 assert.deepEqual(errors,[]);
 console.log('Inventory: all non-consumable items, duplicate stacks, stats, vertical scrolling, fixed close button, pause/resume, keyboard, empty state and four viewports passed.');
}finally{await browser.close();await server.close();}
