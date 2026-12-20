import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
const result=await build({stdin:{contents:`import {createTelemetry} from './src/telemetry/index.js';import {Run} from './src/game.js';window.createTelemetry=createTelemetry;window.Run=Run;`,resolveDir:process.cwd()},bundle:true,write:false,format:'iife'});
const browser=await chromium.launch({headless:true});
try {
  // Exercise real browser timers, not injected manual schedulers. DOM timer
  // functions require the Window receiver when invoked from a queue instance.
  const autoPage=await browser.newPage(), autoRequests=[], autoErrors=[];
  autoPage.on('pageerror',e=>autoErrors.push(e.message));
  await autoPage.route('https://script.google.com/macros/s/TELEMETRY_TEST/exec',async route=>{
    const event=JSON.parse(route.request().postData()); autoRequests.push(event);
    await route.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({schema_version:1,status:'accepted',event_id:event.event_id})});
  });
  await autoPage.setContent('<main>Automatic telemetry delivery fixture</main>');
  await autoPage.addScriptTag({content:result.outputFiles[0].text});
  await autoPage.evaluate(()=>{
    window.__automatic=window.createTelemetry({version:'0.1.2',enabled:true,endpoint:'https://script.google.com/macros/s/TELEMETRY_TEST/exec'});
    window.__automatic.setPreference('enabled');
    const run=new window.Run('barbarian'); window.__automatic.begin(run); run.startFloor(); run.tick(2); window.__automatic.finish(run,'retreat');
  });
  await autoPage.waitForFunction(()=>window.__automatic.queue.entries.length===0,{},{timeout:5000});
  assert.deepEqual(autoRequests.map(x=>x.type),['run_started','run_finished'],'Default browser timers must automatically deliver both events');
  assert.deepEqual(autoErrors,[]); await autoPage.close();
  console.log('Default browser timers: automatic start/finish delivery and ACK queue drain passed.');
  for(const [platform,viewport] of [['PC',{width:1024,height:768}],['Android-layout',{width:393,height:851}],['iOS-layout',{width:390,height:844}]]) {
    const page=await browser.newPage({viewport});const errors=[],requests=[];let offline=true,loseAck=true;
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>route.abort());
    await page.route('https://script.google.com/macros/s/TELEMETRY_TEST/exec',async route=>{
      const request=route.request();requests.push({body:JSON.parse(request.postData()),headers:request.headers()});
      if(offline)return route.abort('internetdisconnected');
      const event=JSON.parse(request.postData());
      await route.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({schema_version:1,status:'accepted',event_id:loseAck?'wrong-ack':event.event_id})});
    });
    await page.setContent('<main>Telemetry transport fixture — no live endpoint</main>');
    await page.addScriptTag({content:result.outputFiles[0].text});
    await page.evaluate(()=>{
      const map=new Map();window.__storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
      // Accessing Telegram identity is a test failure, even if the SDK provides it.
      window.Telegram={WebApp:{get initData(){throw Error('Identity accessed');},get initDataUnsafe(){throw Error('Identity accessed');}}};
      window.__telemetry=window.createTelemetry({version:'0.1.2',enabled:true,endpoint:'https://script.google.com/macros/s/TELEMETRY_TEST/exec',storage:window.__storage,schedule:()=>1,cancel:()=>{}});
      window.__run=new window.Run('succubus',Math.random,window.__telemetry.observe);
      window.__telemetry.begin(window.__run);
    });
    assert.equal(await page.evaluate(()=>window.__telemetry.queue.entries.length),0);
    await page.evaluate(()=>{window.__telemetry.setPreference('enabled');window.__telemetry.begin(window.__run);window.__run.startFloor();window.__run.tick(2);window.__telemetry.finish(window.__run,'retreat');});
    await page.evaluate(()=>window.__telemetry.queue.flush());
    assert.equal(await page.evaluate(()=>window.__telemetry.queue.entries.length),2,'Offline must not block combat or discard events');
    offline=false;
    await page.evaluate(async()=>{window.__telemetry.queue.entries[0].next=0;await window.__telemetry.queue.flush();});
    assert.equal(await page.evaluate(()=>window.__telemetry.queue.entries.length),2,'An unconfirmed ACK must not drop data');
    loseAck=false;
    await page.evaluate(async()=>{window.__telemetry.queue.entries[0].next=0;await window.__telemetry.queue.flush();await window.__telemetry.queue.flush();});
    assert.equal(await page.evaluate(()=>window.__telemetry.queue.entries.length),0);
    assert.equal(new Set(requests.slice(0,3).map(x=>x.body.event_id)).size,1);
    assert.equal(requests.at(-1).body.type,'run_finished');
    for(const r of requests){assert.match(r.headers['content-type'],/^text\/plain/);assert.equal(r.headers.cookie,undefined);assert.doesNotMatch(JSON.stringify(r.body),/initData|telegram_id|username|first_name/);}
    await page.evaluate(()=>{window.__run=new window.Run('mage');window.__telemetry.begin(window.__run);window.__telemetry.setPreference('disabled');});
    assert.equal(await page.evaluate(()=>window.__telemetry.queue.entries.length),0);
    assert.deepEqual(errors,[]);await page.close();console.log(`${platform}: mocked CORS POST, consent, outage, ACK validation, stable retries and opt-out passed.`);
  }
}finally{await browser.close();}

// Real game UI, offline assets, no requests to the production telemetry endpoint.
const {html,art,bundle}=await import('./reward-offline-harness.mjs');
const uiBrowser=await chromium.launch({headless:true});
try{
  const page=await uiBrowser.newPage({viewport:{width:320,height:568}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(html,{waitUntil:'domcontentloaded'});
  await page.evaluate(art=>{window.__offlineArt=art;const m=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}});},art);
  await page.addScriptTag({content:bundle.outputFiles[0].text});await page.locator('#loading').waitFor({state:'detached'});
  await page.locator('[data-action=tools]').click();
  await page.getByRole('button',{name:'Игровая статистика',exact:true}).click();
  await page.getByRole('dialog',{name:'Игровая статистика'}).waitFor();
  assert.match(await page.locator('.privacy-panel').textContent(),/Сбор пока не подключён/);
  for(const [width,height] of [[320,568],[390,844],[1024,768]]){
    await page.setViewportSize({width,height});await page.waitForTimeout(120);
    assert.ok(await page.locator('.privacy-panel').evaluate(el=>{const b=el.getBoundingClientRect();return b.left>=-1&&b.right<=innerWidth+1&&b.top>=-1&&b.bottom<=innerHeight+1;}));
  }
  await mkdir('outputs/previews',{recursive:true});await page.locator('#app').screenshot({path:'outputs/previews/telemetry-privacy.png'});
  await page.getByRole('button',{name:'Отключить статистику',exact:true}).click();
  assert.equal(await page.locator('.privacy-overlay').count(),0);assert.deepEqual(errors,[]);
  console.log('Game settings: privacy text, opt-out, focusable dialog and mobile bounds passed. No real Telegram device test is claimed.');
}finally{await uiBrowser.close();}
