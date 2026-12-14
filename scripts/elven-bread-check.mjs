import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {createServer} from 'vite';
const server=await createServer({server:{host:'127.0.0.1',port:5193}});await server.listen();
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
await page.route('https://**/*', route=>route.abort());
await page.addInitScript(()=>localStorage.setItem('magodurov:intro-seen:v1','1'));

 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/src/game.js*',async route=>{
  const response=await route.fetch();let code=await response.text();
  code=code.replace('this.rng = rng;','this.hero.maxHp = 600; this.hero.hp = 17; this.rng = rng;');
  code=code.replace("this.state = this.isBoss ? 'boss-intro' : 'battle';","this.nextHero = this.nextEnemy = 10000; if (!this.items.length) { this.state = 'reward'; this.offers = [REWARDS.find(r=>r.id==='elven-bread'), SPECIAL_REWARDS.find(r=>r.id==='folya-blessing'), REWARDS.find(r=>r.id==='feast')]; } else this.state = 'battle';");
  await route.fulfill({response,body:code});
 });
 for(let hero=0;hero<3;hero++){
  await page.goto('http://127.0.0.1:5193/?seed=42');await page.waitForSelector('#loading',{state:'detached'});
  await page.getByRole('button',{name:'ИГРАТЬ',exact:false}).click();
  for(let n=0;n<hero;n++)await page.getByRole('button',{name:'Следующий герой'}).click();
  await page.getByRole('button',{name:'НАЧАТЬ ЗАБЕГ',exact:false}).click();
  assert.equal(await page.locator('.rare-label').textContent(),'✧ РЕДКИЙ');
  assert.equal(await page.locator('.rarity-label').count(),1);
  const icon=page.locator('[data-reward=elven-bread] img');
  await icon.evaluate(async img=>{
   await img.decode();const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
   const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);if(ctx.getImageData(0,0,1,1).data[3]!==0)throw new Error('Icon has no transparent corner');
  });
  for(const [width,height]of [[320,568],[360,640],[390,844]]){
   await page.setViewportSize({width,height});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   for(const card of await page.locator('.reward-card').all()){
    const box=await card.boundingBox(),text=await card.locator('.reward-copy').boundingBox();
    assert.ok(text.y>=box.y&&text.y+text.height<=box.y+box.height);
   }
   const last=await page.locator('.reward-card').last().boundingBox(),footer=await page.locator('.reroll-button').boundingBox();
   assert.ok(last.y+last.height<=footer.y&&footer.y+footer.height<=height);
   const health=await page.locator('.reward-health').boundingBox(),first=await page.locator('.reward-card').first().boundingBox();assert.ok(health.y+health.height<=first.y,'Health bar overlaps rewards');
  }
  if(hero===0)await page.locator('#app').screenshot({path:'outputs/previews/elven-bread-reward.png'});
  await page.locator('[data-reward=elven-bread]').click();
  assert.equal(await page.locator('#hero-hp').textContent(),'600 / 600');
  assert.ok((await page.locator('.battle-stats').textContent()).includes(['1.05','1.50','1.80'][hero]));
  await page.getByRole('button', { name: 'Моя сборка' }).click();
  const details=await page.getByRole('dialog').textContent();assert.match(details,/Всего восстановлено: 583 HP/);assert.match(details,/Атак\/сек: \+0,15/);
  if(hero===0)await page.locator('#app').screenshot({path:'outputs/previews/elven-bread-details.png'});
 }
 assert.deepEqual(errors,[]);console.log('Elven bread: transparent icon, rare label with legendary offer, mobile layouts, full healing and permanent speed for all heroes passed.');
}finally{await browser.close();await server.close();}
