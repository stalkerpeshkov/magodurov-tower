import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:5184}});
await server.listen();
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try {
 for (const [width,height] of [[360,640],[390,844],[1280,800]]) {
  const p=await browser.newPage({viewport:{width,height},isMobile:width<500});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  await p.route('https://**/*',r=>r.abort());
  await p.addInitScript(()=>{window.sounds=[];window.addEventListener('game-audio',e=>window.sounds.push(e.detail.name))});
  await p.goto(server.resolvedUrls.local[0]+'?vice&star');
  await p.locator('#loading').waitFor({state:'detached',timeout:60000});
  if(await p.locator('[data-action=telemetry-off]').count())await p.locator('[data-action=telemetry-off]').click();
  const click=a=>p.locator('[data-action="'+a+'"]').first().click({timeout:5000});
  await p.screenshot({path:'../intro'+width+'.png'});
  await click('boss-fight');
  await p.locator('.wanted-stars').waitFor({timeout:3000});
  await click('speed');await click('speed');
  await click('pause');
  const t=await p.evaluate(()=>viceTest.time);
  await p.waitForTimeout(250);
  assert.equal(await p.evaluate(()=>viceTest.time),t);
  await p.locator('.pause-overlay [data-action=pause]').click();
  await p.waitForFunction(()=>viceTest.time>=5);
  assert.ok(await p.locator('.wanted-alert').count());
  await p.screenshot({path:'../vice'+width+'.png'});
  const rect=await p.evaluate(()=>['b','.wanted-stars','.health-track'].map(s=>document.querySelector('.duo-card '+s).getBoundingClientRect().toJSON()));
  console.log(width,rect.map(x=>[x.top,x.bottom]));
  assert.ok(rect[0].bottom<=rect[1].top+.1&&rect[1].bottom<=rect[2].top+.1);
  await p.waitForFunction(()=>viceTest.time>=30.1,null,{timeout:90000});
  assert.equal(await p.locator('.wanted-stars .gold-star').count(),5);
  assert.deepEqual(await p.evaluate(()=>sounds.filter(n=>/wanted/i.test(n))),['wanted','wanted','wanted','wanted','mostWanted']);
  assert.equal(await p.evaluate(()=>viceTest.starBonus),30);
  assert.match(await p.locator('#boss-state').textContent(),/ЗВЕЗДА \+30%/);
  assert.deepEqual(errors,[]);
  await p.close();
 }
} finally {await browser.close();await server.close()}
