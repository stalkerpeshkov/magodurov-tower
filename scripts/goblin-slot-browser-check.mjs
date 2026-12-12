import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
await mkdir('work/goblin-slot/screenshots',{recursive:true});
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const origin=server.resolvedUrls.local[0], browser=await chromium.launch({headless:true});
const results=[];
try {
 for(const [id,category,width,height] of [['magic_hangover','minor_curse',390,844],['magic_amnesia','major_curse',320,568],['goblin_commission','special_curse',390,844],['grandpa_doping','blessing',390,844],['mirror_armor','major_blessing',390,844],['jackpot','jackpot',390,844]]) {
  if(process.env.SLOT_EDGE_ONLY&&!['magic_amnesia','goblin_commission'].includes(id))continue;
  const page=await browser.newPage({viewport:{width,height}}),errors=[],missing=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)missing.push(r.url())});
  await page.route('https://**/*',r=>r.abort());await page.goto(origin+'?seed=42');
  await page.locator('#loading').waitFor({state:'detached',timeout:60000});
  await page.getByRole('button',{name:'Тест лохотрона',exact:true}).click();
  await page.locator('#slot-dev select').selectOption(id);await page.getByRole('button',{name:'Показать событие',exact:true}).click();
  await page.locator('.slot-page').waitFor();
  assert.equal(await page.locator('.slot-cabinet').evaluate(e=>e.complete&&e.naturalWidth>0),true);
  assert.ok((await page.locator('.slot-warning').innerText()).includes('Администрация башни'));
  if(id==='magic_hangover'||width===320)await page.screenshot({path:'work/goblin-slot/screenshots/'+id+'-offered.png'});
  const start=Date.now();await page.locator('.gold[data-action=event-spin]').click();
  await page.evaluate(()=>{for(let n=0;n<10;n++)document.querySelector('[data-action=event-spin]').click()});
  if(width===320){await page.locator('[data-action=event-sound]').click();await page.setViewportSize({width:360,height:640});await page.setViewportSize({width,height});}if(id==='goblin_commission'){await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await page.waitForTimeout(300);await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});}
  if(width===320)await page.addStyleTag({content:'.slot-strip{animation:none!important}'});
  await page.waitForTimeout(1000);assert.equal(await page.locator('.slot-result').count(),0);
  await page.locator(id==='jackpot'?'.event-jackpot':'.slot-result').waitFor({timeout:7000});
  const elapsed=Date.now()-start;assert.ok(elapsed>=3800&&elapsed<6500);
  assert.equal(await page.locator('.is-spinning').count(),0);
  assert.ok(!/50%|25%.*шанс|вероятность|интервал/i.test(await page.locator('#ui').innerText()));
  await page.screenshot({path:'work/goblin-slot/screenshots/'+id+'-result.png'});
  if(id==='jackpot') {assert.equal(await page.locator('.reward-card').count(),3);assert.equal(await page.locator('.reward-legendary').count(),3);assert.equal(await page.locator('.reroll-button').isVisible(),false);await page.locator('.reward-card').first().click();}
  else {await page.getByRole('button',{name:'Продолжить восхождение'}).click();}
  await page.locator('.combat-bottom').waitFor({timeout:6000});
  if(id==='magic_hangover') {await page.locator('[data-effect]').first().click();await page.locator('.event-effect-dialog').waitFor();const hp=await page.locator('#hero-hp').innerText();await page.waitForTimeout(400);assert.equal(await page.locator('#hero-hp').innerText(),hp);await page.getByRole('button',{name:'ПОНЯТНО',exact:true}).click();}
  assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);results.push({id,category,viewport:[width,height],elapsed,passed:true});await page.close();
 }
 const assets=await readdir('dist/assets');const entry=await readFile('dist/assets/'+assets.find(x=>/^index-.*\.js$/.test(x)),'utf8');
 for(const forbidden of ['Тест лохотрона','Показать событие','slot-dev','installEventDevTools'])assert.ok(!entry.includes(forbidden),'production debug leak: '+forbidden);
 await writeFile('work/goblin-slot/'+(process.env.SLOT_EDGE_ONLY?'browser-edges.json':'browser-check.json'),JSON.stringify({results,productionDebugAbsent:true},null,2));console.log(JSON.stringify(results));
} finally {await browser.close();await server.close();}
