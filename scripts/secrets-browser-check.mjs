import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { codes } from '../src/secrets.js';

const server = await createServer({server:{host:'127.0.0.1',port:5197}});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({headless:true, channel:process.env.TEST_BROWSER_CHANNEL || undefined});
  await mkdir('outputs/secrets-preview',{recursive:true});
  for(const telegram of [false,true]) {
    const context = await browser.newContext({viewport:telegram?{width:320,height:568}:{width:1280,height:800},hasTouch:telegram,isMobile:telegram});
    const page=await context.newPage();
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    await page.route('https://**/*',route=>route.abort());
    if(telegram)await page.addInitScript(()=>{
      window.Telegram={WebApp:{platform:'android',isVersionAtLeast:()=>true,ready(){},expand(){},onEvent(){}}};
      Object.defineProperty(navigator,'clipboard',{value:undefined});
    });
    else await context.grantPermissions(['clipboard-read','clipboard-write']);
    await page.goto(server.resolvedUrls.local[0]+'?seed=42&special=secrets');
    await page.locator('#loading').waitFor({state:'detached'});
    const action=id=>page.locator('[data-action="'+id+'"]');
    const click=id=>action(id).first().click();
    const snap=async name=>{
      if(telegram)await page.screenshot({path:'outputs/secrets-preview/'+name+'.png'});
      assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.spells')].every(e=>e.scrollWidth<=e.clientWidth+1)));
    };
    const enter=async value=>{
      const input=page.locator('#spell-form input');
      await input.fill(value);await input.press('Enter');
    };
    if(telegram)assert.equal(await page.locator('html').getAttribute('data-telegram'),'true');
    await snap('menu');
    await click('tools');await click('secrets');
    await enter('not-a-code');
    assert.ok(await page.locator('.spells output').textContent());
    assert.equal(await page.locator('.spell-card').count(),0);
    await enter('  '+codes[1].text.toLowerCase()+'  ');
    await enter(codes[14].text);
    await snap('library');
    await click('copy-code');
    await page.locator('.spells output:not(:empty)').waitFor();
    if(!telegram)assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),codes[14].text);
    else assert.match(await page.locator('.spells output').textContent(),/экрана/);
    await click('close-library');await click('play');await click('intro-continue');await click('start');
    await snap('confirm');await click('coded');await snap('starter');
    assert.equal(await action('take-starter').count(),3);
    await click('take-starter');
    assert.equal(await page.evaluate(()=>window.secretDebug.run().items.length),1);
    await snap('battle');await click('magic-info');await click('exit-magic');
    await click('pause');await click('retreat');
    assert.match(await page.locator('.defeat').textContent(),/с запретной магией/);
    await click('menu');await click('tools');await click('secrets');await click('arm-code');await click('close-library');
    await click('play');await click('start');await click('plain');
    assert.equal(await page.evaluate(()=>window.secretDebug.run().mode),'normal');
    await click('pause');await click('retreat');await click('menu');
    for(const floor of [50,100]){
      await page.evaluate(([n,text])=>window.secretDebug.milestone(n,4,text),[floor,codes[19].text]);
      await page.locator('[data-reward]').first().click();
      await snap(floor===50?'discovery':'repeat');
      assert.match(await page.locator('.spells').textContent(),floor===50?/Новый код/:/Уже известный/);
      await click('resume-climb');
      assert.equal(await page.evaluate(()=>window.secretDebug.run().cleared),floor);
    }
    await page.reload();await page.locator('#loading').waitFor({state:'detached'});
    await click('tools');await click('secrets');
    assert.equal(await page.locator('.spell-card').count(),3);
    assert.deepEqual(errors,[]);
    console.log(telegram?'Telegram stub 320x568':'Web 1280x800','passed');
    await context.close();
  }
}finally{await browser?.close();await server.close()}
