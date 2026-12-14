import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {createServer} from 'vite';
const server=await createServer({server:{host:'127.0.0.1',port:5194}});await server.listen();
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
await page.route('https://**/*', route=>route.abort());
await page.addInitScript(()=>localStorage.setItem('magodurov:intro-seen:v1','1'));

 const errors=[];page.on('pageerror',e=>errors.push(e.message));let cleared=6;
 await page.route('**/src/game.js*',async route=>{
  const response=await route.fetch();let code=await response.text();
  code=code.replace('this.rng = rng;','this.hero.hp = 41; this.rng = rng;');
  code=code.replace("this.state = this.isBoss ? 'boss-intro' : 'battle';",`if (!this.items.length) { this.cleared = this.floor = ${cleared}; this.isBoss = this.floor % 10 === 0; this.state = 'reward'; this.offers = [REWARDS.find(r=>r.id==='fate-scroll'), REWARDS.find(r=>r.id==='elven-bread'), SPECIAL_REWARDS.find(r=>r.id==='folya-blessing')]; } else { this.nextHero = this.nextEnemy = 10000; this.state = this.isBoss ? 'boss-intro' : 'battle'; }`);
  await route.fulfill({response,body:code});
 });
 for(cleared of [6,4,9]){
  await page.goto('http://127.0.0.1:5194/?seed=42');await page.waitForSelector('#loading',{state:'detached'});
  await page.getByRole('button',{name:'ИГРАТЬ',exact:false}).click();await page.getByRole('button',{name:'НАЧАТЬ ЗАБЕГ',exact:false}).click();
  assert.equal(await page.locator('.mythic-label').textContent(),'✺ МИФИЧЕСКИЙ');
  await page.locator('[data-reward=fate-scroll] img').evaluate(async image=>{await image.decode();const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;const x=c.getContext('2d');x.drawImage(image,0,0);if(x.getImageData(0,0,1,1).data[3]!==0)throw new Error('No transparent corner');});
  for(const[width,height]of [[320,568],[360,640],[390,844]]){
   await page.setViewportSize({width,height});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   for(const card of await page.locator('.reward-card').all()){
    const box=await card.boundingBox(),text=await card.locator('.reward-copy').boundingBox();assert.ok(text.y>=box.y&&text.y+text.height<=box.y+box.height);
   }
   const foot=await page.locator('[data-action=reroll]').boundingBox();assert.ok(foot.y+foot.height<=height,'Mythic rewards must fit on phone');
  }
  if(cleared===6)await page.locator('#app').screenshot({path:'outputs/previews/mythic-scroll-card.png'});
  const oldVersion=await page.locator('[data-reward=fate-scroll]').getAttribute('data-reward-version');
  await page.locator('[data-reward=fate-scroll]').click();
  await page.getByRole('heading',{name:'Судьбу удалось обойти!'}).waitFor();
  assert.match(await page.locator('.overlay-page>.eyebrow').textContent(),new RegExp('ЭТАЖ '+(cleared+1)+' ПРОПУЩЕН'));
  assert.equal(await page.locator('[data-reward]').count(),3);assert.equal(await page.locator('.boss-intro').count(),0);
  assert.notEqual(await page.locator('[data-reward]').first().getAttribute('data-reward-version'),oldVersion);
  assert.match(await page.locator('.survivor').textContent(),/41 \/ 160/);
  if(cleared===9){assert.equal(await page.locator('.rarity-label').count(),1);assert.equal(await page.locator('.reward-legendary').count(),1);await page.locator('#app').screenshot({path:'outputs/previews/mythic-scroll-boss-skipped.png'});}
  await page.locator('[data-reward]:not([data-reward=fate-scroll])').first().click();
  await page.getByRole('heading',{name:'ЭТАЖ '+(cleared+2),exact:true}).waitFor();
  await page.getByRole('button',{name:'Моя сборка'}).click();
  assert.match(await page.locator('[data-item=fate-scroll]').textContent(),/Пропущено этажей без боя: 1/);
 }
 assert.deepEqual(errors,[]);console.log('Mythic scroll: icon, three simultaneous tiers on phones, normal and boss skips, guaranteed rewards, unchanged HP, new reward version, following floor and inventory history passed.');
}finally{await browser.close();await server.close();}
