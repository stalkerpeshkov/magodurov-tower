import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
const server = await createServer({server:{host:'127.0.0.1',port:5191}}); await server.listen();
const browser = await chromium.launch({headless:true});
try {
  const page=await browser.newPage({viewport:{width:390,height:844}});
await page.route('https://**/*', route=>route.abort());
await page.addInitScript(()=>localStorage.setItem('magodurov:intro-seen:v1','1'));

  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  let mode='normal';
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch(); const code=(await response.text()).replace('const game = createArena();','const game = createArena(); window.__testGame = game;');
    await route.fulfill({response,body:code});
  });
  await page.route('**/src/game.js*',async route=>{
    const response=await route.fetch();let code=await response.text();
    if(mode==='death')code=code.replace('const hpDamage = hit - absorbed;','const hpDamage = fromHero ? hit - absorbed : defender.hp;');
    if(mode==='boss')code=code.replace('this.cleared = 0;','this.cleared = 9;');
    await route.fulfill({response,body:code});
  });
  async function select(){
    await page.goto('http://127.0.0.1:5191/?seed=42');await page.waitForSelector('#loading',{state:'detached'});
    await page.getByRole('button',{name:'ИГРАТЬ',exact:false}).click();
    await page.getByRole('button',{name:'Предыдущий герой'}).click();
    await page.getByRole('button',{name:'Предыдущий герой'}).click();
    assert.equal(await page.locator('.carousel-card').getAttribute('data-hero'),'archer');
    assert.equal(await page.locator('.carousel-position').textContent(),'');
    assert.equal(await page.locator('.carousel-dots i').count(),4);
    assert.equal(await page.locator('.carousel-dots i.active').count(),1);
  }
  await select();
  assert.deepEqual(await page.locator('.stats b').allTextContents(),['144','13','3','1,65']);
  for(const [width,height] of [[320,568],[360,640],[390,844],[1280,800]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const card=await page.locator('.carousel-card').boundingBox(),start=await page.locator('.start').boundingBox();
    assert.ok(card.y+card.height<start.y);
    assert.equal(await page.locator('.carousel-card').evaluate(n=>n.scrollHeight>n.clientHeight+1),false);
    for(const selector of ['.carousel-card .pixel-character','.gear img'])await page.locator(selector).evaluateAll(async images=>{for(const image of images)await image.decode();});
  }
  await page.setViewportSize({width:390,height:844});
  await page.locator('#app').screenshot({path:'outputs/previews/hero-carousel-archer.png'});
  await page.getByRole('button',{name:'НАЧАТЬ ЗАБЕГ',exact:false}).click();
  assert.equal(await page.locator('#hero-hp').textContent(),'144 / 144');
  await page.waitForFunction(()=>window.__testGame.scene.getScene('Arena').children.getByName('archer-arrow'));
  await page.locator('#app').screenshot({path:'outputs/previews/archer-battle.png'});
  assert.equal(await page.evaluate(()=>window.__testGame.scene.getScene('Arena').heroSprite.texture.key),'archer');
  await page.waitForSelector('[data-reward]',{timeout:20000});
  await page.locator('[data-reward]').first().click();
  await page.getByRole('heading',{name:'ЭТАЖ 2',exact:true}).waitFor();
  await page.getByRole('button',{name:'Приостановить бой'}).click();
  await page.getByRole('button',{name:'Закончить забег'}).click();
  assert.match(await page.locator('.result p').textContent(),/Астарионэль/);
  await page.getByRole('button',{name:'ЕЩЁ ЗАБЕГ',exact:false}).click();
  assert.equal(await page.locator('#hero-hp').textContent(),'144 / 144');
  mode='death';await select();await page.getByRole('button',{name:'НАЧАТЬ ЗАБЕГ',exact:false}).click();
  await page.getByRole('heading',{name:'Обмануть смерть?'}).waitFor();
  await page.getByRole('button',{name:'ПРОДОЛЖИТЬ ПУТЬ'}).click();
  assert.equal(await page.locator('#hero-hp').textContent(),'144 / 144');
  assert.equal(await page.evaluate(()=>window.__testGame.scene.getScene('Arena').heroSprite.texture.key),'archer');
  await page.getByRole('heading',{name:'Башня оказалась выше.'}).waitFor();
  mode='boss';await select();await page.getByRole('button',{name:'НАЧАТЬ ЗАБЕГ',exact:false}).click();
  await page.getByRole('heading',{name:'Босс преграждает путь'}).waitFor();
  await page.getByRole('button',{name:'К БОЮ!',exact:false}).click();
  assert.equal(await page.locator('#hero-hp').textContent(),'144 / 144');
  await page.waitForFunction(()=>window.__testGame.scene.getScene('Arena').children.getByName('archer-arrow'));
  assert.deepEqual(errors,[]);
  console.log('Archer: all stats and equipment, four layouts, arrow projectile, rewards, next floor, retry, second chance and boss battle passed.');
}finally{await browser.close();await server.close();}
