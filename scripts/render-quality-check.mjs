import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {createServer} from 'vite';
const server=await createServer({server:{host:'127.0.0.1',port:5196}});await server.listen();
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport:{width:1154,height:2048},deviceScaleFactor:1});
 const page=await context.newPage();
await page.route('https://**/*', route=>route.abort());
await page.addInitScript(()=>localStorage.setItem('magodurov:intro-seen:v1','1'));
const errors=[];page.on('pageerror',e=>errors.push(e.message));let baseline=false;
 await page.route('**/src/main.js*',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('const game = createArena();','const game = createArena(); window.__testGame = game;')});});
 await page.route('**/src/game.js*',async route=>{const response=await route.fetch();const code=(await response.text()).replace('const template = this.boss ?? enemyForFloor(this.floor, this.rng);',"const template = this.boss ?? enemiesForFloor(this.floor).find(e=>e.id==='skeleton');").replace("this.nextEnemy = this.enemyAbility?.kind === 'ambush' ? 0 : 1 / this.enemy.speed;",'this.nextEnemy = this.nextHero = 10000;');await route.fulfill({response,body:code});});
 await page.route('**/src/render-layout.js*',async route=>{const response=await route.fetch();let code=await response.text();if(baseline)code=code.replace('return Math.min(4, Math.max(2, Math.ceil(scale * (window.devicePixelRatio || 1) * 4) / 4));','return 1;').replace('sprite.setScale(scale);','sprite.setDisplaySize(width, height);');await route.fulfill({response,body:code});});
 async function enter(){await page.goto('http://127.0.0.1:5196/?seed=42');await page.waitForSelector('#loading',{state:'detached'});await page.getByRole('button',{name:'ИГРАТЬ',exact:false}).click();await page.getByRole('button',{name:'Предыдущий герой'}).click();await page.getByRole('button',{name:'Предыдущий герой'}).click();await page.getByRole('button',{name:'НАЧАТЬ ЗАБЕГ',exact:false}).click();await page.waitForTimeout(150);}
 async function shot(name){const box=await page.locator('#app').boundingBox();const scale=box.width/360;await page.screenshot({path:'outputs/previews/'+name+'.png',clip:{x:box.x,y:box.y+145*scale,width:box.width,height:270*scale}});}
 baseline=true;await enter();assert.equal(await page.locator('canvas').getAttribute('width'),'360');await shot('battle-render-before');
 baseline=false;await enter();
 const formats=await page.evaluate(()=>{
  const scene=window.__testGame.scene.getScene('Arena');const result=[];
  for(const id of ['barbarian','mage','archer','mushroom','goblin','skeleton','boss-false-king','boss-fungal-pope','boss-necro-auditor','boss-hod-kotami']){
   scene.show('battle',{heroId:'archer',enemyId:id,location:{texture:'arena-throne'},state:'battle'});
   const s=scene.enemySprite;result.push({id,width:s.width,height:s.height,uniform:Math.abs(s.scaleX-s.scaleY)<1e-10,ratio:s.displayWidth/s.displayHeight});
  }
  scene.show('battle',{heroId:'archer',enemyId:'skeleton',location:{texture:'arena-throne'},state:'battle'});return result;
 });
 for(const row of formats){assert.ok(row.uniform,row.id);assert.ok(Math.abs(row.ratio-row.width/row.height)<1e-8,row.id);}
 for(const [width,height]of [[320,568],[390,844],[1280,800],[1154,2048]]){
  await page.setViewportSize({width,height});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await page.waitForTimeout(150);
  const state=await page.evaluate(()=>{
   const g=window.__testGame,s=g.scene.getScene('Arena'),cam=s.cameras.main,c=g.canvas.getBoundingClientRect(),app=document.querySelector('#app').getBoundingClientRect(),p=cam.getWorldPoint(cam.width/2,cam.height/2);
   return{width:g.canvas.width,height:g.canvas.height,density:s.renderDensity,canvas:c.width,app:app.width,x:p.x,y:p.y,viewWidth:cam.worldView.width};
  });
  assert.ok(state.density>=2);assert.equal(state.width,360*state.density);assert.equal(state.height,640*state.density);
  assert.ok(Math.abs(state.canvas-state.app)<1);assert.ok(Math.abs(state.x-180)<1&&Math.abs(state.y-320)<1);assert.equal(state.viewWidth,360);
 }
 await shot('battle-render-after');
 const dprPage=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3});
 await dprPage.goto('http://127.0.0.1:5196/');await dprPage.waitForSelector('#loading',{state:'detached'});
 assert.equal(await dprPage.locator('canvas').getAttribute('width'),'1170');await dprPage.close();
 assert.deepEqual(errors,[]);console.log(JSON.stringify({result:'High-resolution canvas, exact world alignment, all hero/enemy proportions, live resizing, DPR 3 and screenshots passed',formats}));
}finally{await browser.close();await server.close();}
