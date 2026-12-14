import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:5211}});
await server.listen();
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try {
 for (const floor of [80,90]) for (const [width,height] of [[360,640],[390,844],[1280,800]]) {
  const p=await browser.newPage({viewport:{width,height},isMobile:width<500});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  await p.route('https://**/*',r=>r.abort());
  await p.addInitScript(()=>{window.sounds=[];window.addEventListener('game-audio',e=>window.sounds.push(e.detail.track??e.detail.name))});
  await p.goto(server.resolvedUrls.local[0]+'?special='+floor+'&seed=1');
  await p.locator('#loading').waitFor({state:'detached',timeout:60000});
  if(await p.locator('[data-action=telemetry-off]').count())await p.locator('[data-action=telemetry-off]').click();
  assert.ok(await p.locator('.boss-portrait img').evaluate(el=>el.naturalWidth>0));
  await p.screenshot({path:'../intro-'+floor+'-'+width+'.png'});
  await p.locator('[data-action=boss-fight]').click();
  await p.evaluate(()=>{
    if(specialTest.floor===80) specialTest.enemy.hp=620;
    else specialTest.time=4.95;
    specialTest.nextEnemy=7;
    specialTest.nextHero=specialTest.time+.3;
  });
  await p.waitForFunction(()=>sounds.includes(specialTest.floor===80?'edition':'patch'),null,{timeout:10000});
  await p.screenshot({path:'../fight-'+floor+'-'+width+'.png'});
  await p.waitForFunction(()=>sounds.includes('boss'),null,{timeout:15000});
  await p.locator('[data-action=pause]').first().click();
  const time=await p.evaluate(()=>specialTest.time);
  await p.waitForTimeout(150);
  assert.equal(await p.evaluate(()=>specialTest.time),time);
  assert.ok(await p.evaluate(()=>sounds.includes('boss')));
  assert.deepEqual(errors,[]);
  console.log(floor,width,await p.evaluate(()=>sounds));
  await p.close();
 }
} finally {await browser.close();await server.close();}
