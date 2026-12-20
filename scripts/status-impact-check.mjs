import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:5196}});
await server.listen();
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:360,height:640}});
 const errors=[];
 await page.route('https://**/*',r=>r.abort());
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 await page.route('https://**/*',r=>r.abort());
 await page.route('**/src/main.js*',async r=>{
  const res=await r.fetch();
  await r.fulfill({response:res,body:(await res.text())+'\nwindow.previewArena=arena;'});
 });
 await page.goto(server.resolvedUrls.local[0]+'?seed=12');
 await page.click('[data-action=play]');
 if(await page.locator('[data-action=intro-continue]').count())await page.click('[data-action=intro-continue]');
 await page.click('[data-action=start]');
 await page.waitForSelector('[data-action=speed]');
 for(const reduced of [false,true]){
  await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
  const states=await page.evaluate(()=>{
   const a=window.previewArena();
   for(const status of ['blood','fire','poison','blast','thorns','counter']){
     a.hit({status,damage:21,from:'hero',slowed:status==='blood'});
     a.hit({status,damage:13,from:'hero'});
   }
   const count=a.children.getAll().filter(o=>o.name.startsWith('impact-')).length;
   if(count!==6)throw Error('Duplicate effect containers');
   return [...a.impacts.values()].map(({total})=>total);
  });
  assert.deepEqual(states,Array(6).fill(34));

  await page.waitForFunction(()=>window.previewArena().impacts.size===0);
 }
 assert.deepEqual(errors,[]);
 console.log("Combat effects: all six sources merged and cleared in both motion modes");
}finally{await browser.close();await server.close()}
