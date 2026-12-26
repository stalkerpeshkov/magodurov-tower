import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

// Проверяем собранный dist на вложенном URL, а не исходники через Vite.
const version = JSON.parse(await readFile('package.json', 'utf8')).version;
const dist = path.resolve('dist');
const prefix = '/test-owner/magodurov/';
const mime = {'.webp':'image/webp','.mp3':'audio/mpeg','.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'};
const html = await readFile(path.join(dist, 'index.html'), 'utf8');
assert.ok(html.includes('https://telegram.org/js/telegram-web-app.js'));
assert.ok(!/src="\/(?:assets|art)\//.test(html));
assert.ok((await stat(path.join(dist, '.nojekyll'))).isFile());
const entry = [...html.matchAll(/src="([^"]+\.js)"/g)].map(match => match[1]).find(src => src.startsWith('./assets/'));
assert.ok(entry, 'Production entry script is missing');
const entryScript = await readFile(path.join(dist, entry), 'utf8');
assert.ok(entryScript.includes('run_started') && entryScript.includes('run_finished'), 'Telemetry module was not connected to the production entry point');
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (!url.pathname.startsWith(prefix)) throw new Error('Outside project URL');
    const file = path.resolve(dist, decodeURIComponent(url.pathname.slice(prefix.length)) || 'index.html');
    if (!file.startsWith(dist + path.sep)) throw new Error('Outside dist');
    res.setHeader('Content-Type', mime[path.extname(file)] ?? 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('Not found'); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({headless:true});
try {
  for (const mode of ['browser', 'telegram', 'desktop', 'old-telegram']) {
    const page = await browser.newPage({viewport:{width:390,height:844}});
    const errors=[], missing=[];
    page.on('pageerror', e=>errors.push(e.message));
    page.on('response', r=>{if(r.url().startsWith(origin) && r.status()>=400)missing.push(r.url());});
    await page.route('https://**/*', route=>route.abort());
    await page.route('https://telegram.org/js/telegram-web-app.js*', route=> {
      if (mode==='browser') return route.abort();
      return route.fulfill({contentType:'text/javascript',body:`
        window.__calls=[];window.__tgEvents={};
        const methods=['ready','expand','setHeaderColor','setBackgroundColor','setBottomBarColor','requestFullscreen','exitFullscreen','lockOrientation'];
        const app={platform:'${mode==='desktop'?'tdesktop':'ios'}',version:'${mode!=='old-telegram'?'8.0':'6.0'}',viewportHeight:844,isFullscreen:false,
          safeAreaInset:${mode==='telegram'?'{top:24,bottom:16,left:0,right:0}':'{}'},
          contentSafeAreaInset:${mode==='telegram'?'{top:48,bottom:0,left:0,right:0}':'{}'},
          isVersionAtLeast(v){return parseFloat(this.version)>=parseFloat(v)},
          onEvent(name,fn){window.__tgEvents[name]=fn}};
        for(const method of methods)app[method]=(...args)=>{window.__calls.push([method,...args]);if(method==='requestFullscreen')app.isFullscreen=true;if(method==='exitFullscreen')app.isFullscreen=false;if(method.endsWith('Fullscreen'))window.__tgEvents.fullscreenChanged()};
        window.Telegram={WebApp:app};`});
    });
    await page.goto(origin+prefix+'?seed=42');
    await page.waitForSelector('#loading',{state:'detached',timeout:60000}).catch(error=>{
      console.error(JSON.stringify({mode,errors,missing,loading:'Startup did not finish'}));
      throw error;
    });
    await page.locator('[data-action=play]').waitFor();
    const portrait=page.locator('.menu-cover');
    await portrait.evaluate(img=>img.decode());
    const cover=await portrait.getAttribute('src');
    if (mode === 'browser') {
      await page.evaluate(async () => {
        for (const id of ['boris', 'lady', 'mage-v2', 'archer', 'peshik']) {
          const image = new Image();
          image.src = './art/menu-' + id + '.webp';
          await image.decode();
        }
      });
    }
    assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('.mp3'))),false);
    await page.evaluate(()=>{window.musicStarts=[];window.addEventListener('game-audio',e=>{if(e.detail.name==='music')window.musicStarts.push(e.detail.track);});});
    await page.locator('[data-action=sound]').click();
    await page.waitForFunction(()=>window.musicStarts.includes('menu'));
    await page.locator('[data-channel=effectsOn]').click();
    await page.locator('[data-action=sound-close]').click();
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('magodurov.audio.v1')).effectsOn),false);
    // Must exist even when the endpoint or Telegram SDK is unavailable.
    assert.equal(await page.locator('.menu-copy,[data-action=blog],[data-action=secrets],.statistics-link').count(),0);
    assert.deepEqual(await page.locator('#app').evaluate(app => {
      const panel = document.createElement('div');
      panel.className = 'spells';
      panel.innerHTML = '<span>Текст</span><img><input><code>Код</code>';
      app.append(panel);
      const selection = Array.from(panel.children, el => getComputedStyle(el).userSelect);
      const drag = new DragEvent('dragstart', {bubbles:true, cancelable:true});
      panel.querySelector('img').dispatchEvent(drag);
      panel.remove();
      return [selection, drag.defaultPrevented];
    }), [['none','none','text','text'], true]);
    const controls=await page.locator('.tower-icon').evaluateAll(buttons=>buttons.map(b=>{
      const a=b.getBoundingClientRect(), i=b.querySelector('svg').getBoundingClientRect();
      return Math.abs(a.left+a.right-i.left-i.right)<1 && Math.abs(a.top+a.bottom-i.top-i.bottom)<1;
    }));
    assert.deepEqual(controls,[true,true,true]);
    await page.locator('[data-action=tools]').click();
    if (mode==='browser') {
      const openGuide = id => page.locator('[data-guide="'+id+'"]').click();
      const entry = id => page.locator('[data-guide=entry][data-id="'+id+'"]').click();
      const back = () => page.keyboard.press('Escape');
      await openGuide('bestiary');
      await page.getByRole('button',{name:'Боссы',exact:true}).click();
      await entry('boss-folika');
      assert.match(await page.locator('.guide article').innerText(),/100-й этаж/);
      await openGuide('prev');
      assert.match(await page.locator('.guide article').innerText(),/Хранитель/);
      await back();
      await back();
      await openGuide('encyclopedia');
      await page.getByRole('button',{name:'Эволюции',exact:true}).click();
      const offsets = await page.locator('.guide-grid button').evaluateAll(cards => cards.map(card => {
        const result = card.querySelector('b');
        const range = document.createRange();
        range.selectNodeContents(result.parentElement.firstChild);
        const titleLeft = range.getBoundingClientRect().left;
        range.selectNodeContents(result);
        return Math.abs(range.getBoundingClientRect().left - titleLeft);
      }));
      assert.ok(offsets.length && offsets.every(px => px < 1), 'Строка ×3 должна начинаться под названием предмета');
      await page.getByRole('button',{name:'Предметы',exact:true}).click();
      await entry('cat-in-bag');
      assert.match(await page.locator('.guide article').innerText(),/Неизвестный эффект/);
      await back();
      assert.ok(await page.locator('.guide-grid').evaluate(el=>el.scrollTop>0));
      await entry('hungry-axe');
      assert.match(await page.locator('.guide article').innerText(),/Цена/);
      await back();
      await back();
    }
    await page.keyboard.press('Escape');
    assert.equal(await portrait.getAttribute('src'),cover);
    await page.locator('[data-action=tools]').click();
    await page.getByRole('button',{name:'Игровая статистика',exact:true}).click();
    await page.getByRole('dialog',{name:'Игровая статистика',exact:true}).waitFor();
    await page.getByRole('button',{name:'Отключить статистику',exact:true}).click();
    assert.equal(await page.locator('.privacy-overlay').count(),0);
    if(mode!=='browser') {
      await page.waitForFunction(()=>document.documentElement.dataset.telegram==='true');
      const calls=await page.evaluate(()=>window.__calls.map(c=>c[0]));
      assert.ok(calls.includes('ready'));
      assert.equal(calls.includes('expand'),mode!=='desktop');
      assert.equal(calls.some(c=>c.endsWith('Fullscreen')),false);
      assert.equal(calls.includes('lockOrientation'),mode!=='old-telegram');
      const toggle=page.locator('[data-action=fullscreen]');
      if(mode==='old-telegram') assert.ok(await toggle.isHidden());
      else {
        await toggle.click();
        assert.equal(await toggle.getAttribute('aria-label'),'Выйти из полноэкранного режима');
        await toggle.click();
        assert.equal(await toggle.getAttribute('aria-label'),'Полный экран');
        await page.evaluate(()=>{window.Telegram.WebApp.isFullscreen=true;window.__tgEvents.fullscreenChanged()});
        assert.equal(await toggle.getAttribute('aria-label'),'Выйти из полноэкранного режима');
        await toggle.click();
      }
    }
    for(const [width,height]of [[320,568],[390,844],[844,390]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const boxes=await page.evaluate(()=>{
        const a=document.querySelector('#app').getBoundingClientRect(),v=document.querySelector('#viewport').getBoundingClientRect();
        return {a:{x:a.x,y:a.y,right:a.right,bottom:a.bottom,width:a.width,height:a.height},v:{x:v.x,y:v.y,right:v.right,bottom:v.bottom}};
      });
      assert.ok(boxes.a.x>=boxes.v.x-1&&boxes.a.y>=boxes.v.y-1&&boxes.a.right<=boxes.v.right+1&&boxes.a.bottom<=boxes.v.bottom+1);
      assert.ok(Math.abs(boxes.a.width/boxes.a.height-360/640)<.001);
      if(mode==='telegram') assert.ok(boxes.a.y>=72&&boxes.a.bottom<=height-16+1);
    }
    await page.setViewportSize({width:390,height:844});
    if(mode==='browser') {
      await page.locator('[data-action=fullscreen]').click();
      await page.waitForFunction(()=>!!document.fullscreenElement);
      await page.locator('[data-action=fullscreen]').click();
      await page.waitForFunction(()=>!document.fullscreenElement);
    }
    assert.ok((await page.locator('.version').textContent()).includes(version), 'Menu version differs from package version');
    await page.evaluate(async () => {
      for (const id of ['sturdy-flask', 'argument-fork', 'confidence-pot', 'hustle-socks', 'health-certificate', 'suspicious-broth']) {
        const image = new Image(); image.src = new URL(`art/${id}.png`, location.href).href;
        await image.decode();
        if (!image.naturalWidth || image.naturalWidth !== image.naturalHeight) throw new Error(`Invalid item icon: ${id}`);
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
        const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
        if (context.getImageData(0, 0, 1, 1).data[3] !== 0) throw new Error(`Opaque item background: ${id}`);
      }
    });
    const windowCalls=()=>page.evaluate(()=>window.__calls?.filter(([name])=>name.endsWith('Fullscreen')).map(([name])=>name));
    const beforePlay=await windowCalls();
    await page.locator('[data-action=play]').click();
    assert.deepEqual(await windowCalls(),beforePlay);
    if (await page.locator('[data-action=intro-continue]').count()) await page.locator('[data-action=intro-continue]').click();
    await page.locator('[data-action=trials]').click();
    const poison=page.locator('[data-trial=poison]');
    assert.match(await poison.innerText(),/0,5 защиты/);
    await page.locator('[data-action=trial-back]').click();
    await page.locator('[data-action=hero-next]').click();
    // Короткий первый бой не должен закончиться, пока CI переключает скорости.
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now()+1000));
    await page.locator('[data-action=start]').click();
    for (const label of ['×1', '×1,5', '×2']) {
      assert.equal(await page.locator('[data-action=speed]').textContent(), label);
      await page.locator('[data-action=speed]').click();
    }
    assert.equal(await page.locator('[data-action=speed]').textContent(), '×1');
    const flask=page.locator('[data-action=use-flask]');
    assert.equal(await flask.isEnabled(),false);
    assert.equal(await flask.locator('[data-flask-count]').textContent(),'1/2');
    // Первый удар зависит от скорости случайного противника.
    const heroHp = page.locator('#hero-hp');
    const fullHp = await heroHp.textContent();
    for (let elapsed = 0; elapsed < 5000 && await heroHp.textContent() === fullHp; elapsed += 100) {
      await page.clock.runFor(100);
    }
    const [current, maximum] = (await heroHp.textContent()).split(' / ').map(Number);
    assert.ok(current > 0 && current < maximum, mode + ' expected damage before using flask');
    assert.equal(await flask.isEnabled(),true);
    await flask.click();
    assert.equal(await flask.locator('[data-flask-count]').textContent(),'0/2');
    const health=(await page.locator('#hero-hp').textContent()).split(' / ').map(Number);
    assert.equal(health[0],health[1]);
    await page.locator('[data-action=inventory]').click();
    await page.locator('.inventory-panel').waitFor();
    assert.match(await page.locator('[data-consumable=sturdy-flask]').textContent(),/В ЗАПАСЕ: 0 \/ 2/);
    await page.locator('[data-action=close-inventory]').first().click();
    if(mode==='desktop') {
      assert.deepEqual(await windowCalls(),['requestFullscreen','exitFullscreen','exitFullscreen']);
      await page.locator('.battle-top [data-action=pause]').click();
      const toggle=page.locator('.pause-overlay [data-action=fullscreen]');
      await toggle.click();
      await toggle.click();
      assert.deepEqual((await windowCalls()).slice(-2),['requestFullscreen','exitFullscreen']);
      const original = await page.evaluate(() => {
        const app=window.Telegram.WebApp;
        window.restoreRequest=app.requestFullscreen;
        app.requestFullscreen=()=>window.__tgEvents.fullscreenFailed();
        return app.isFullscreen;
      });
      assert.equal(original,false);
      await toggle.click();
      await toggle.click();
      await page.waitForFunction(()=>!!document.fullscreenElement);
      await toggle.click();
      await page.waitForFunction(()=>!document.fullscreenElement);
      await page.evaluate(()=>{window.Telegram.WebApp.requestFullscreen=window.restoreRequest});
      await page.locator('.pause-overlay [data-action=pause]').click();
    }
    if(mode==='telegram') {
      await page.evaluate(()=>window.__tgEvents.deactivated());
      await page.locator('.pause-overlay').waitFor();
      await page.locator('.pause-overlay [data-action=pause]').click();
      await page.evaluate(()=>{const a=window.Telegram.WebApp;a.contentSafeAreaInset.top=64;window.__tgEvents.contentSafeAreaChanged();});
      assert.ok(await page.locator('#app').evaluate(el=>el.getBoundingClientRect().top>=88));
    }
    await page.clock.resume();
    await page.locator('[data-reward]').first().waitFor({timeout:45000});
    const heroHP = await page.locator('.survivor').textContent();
    const healthBar = page.getByRole('progressbar', {name:'Здоровье героя'});
    assert.ok(Number(await healthBar.getAttribute('aria-valuenow')) > 0);
    assert.ok(await healthBar.evaluate(el => el.getBoundingClientRect().bottom <= document.querySelector('.reward-list').getBoundingClientRect().top));
    let before = (await page.locator('[data-reward]').allTextContents()).sort();
    await page.getByRole('button', {name:'РЭРОЛЛ * х2', exact:false}).click();
    assert.notDeepEqual((await page.locator('[data-reward]').allTextContents()).sort(), before);
    assert.equal(await page.locator('.survivor').textContent(), heroHP);
    before = (await page.locator('[data-reward]').allTextContents()).sort();
    await page.getByRole('button', {name:'РЭРОЛЛ * х1', exact:false}).click();
    assert.notDeepEqual((await page.locator('[data-reward]').allTextContents()).sort(), before);
    assert.equal(await page.getByRole('button', {name:'РЭРОЛЛов не осталось', exact:false}).isEnabled(), false);
    for (const [width,height] of [[320,568],[390,844]]) {
      await page.setViewportSize({width,height});
      const fits = await page.locator('.reward-page').evaluate(panel => {
        const box=panel.getBoundingClientRect(), button=panel.querySelector('.reroll-button').getBoundingClientRect();
        const health=panel.querySelector('.reward-health').getBoundingClientRect(), cards=panel.querySelector('.reward-list').getBoundingClientRect();
        return health.bottom<=cards.top && cards.bottom<=button.top && button.left>=box.left && button.right<=box.right && button.bottom<=box.bottom && panel.scrollHeight<=panel.clientHeight+1;
      });
      assert.ok(fits, 'Reward screen or reroll button does not fit mobile viewport');
    }

    await page.locator('[data-reward]:not([data-reward=fate-scroll])').first().click();
    await page.getByRole('heading',{name:'ЭТАЖ 2',exact:true}).waitFor();
    assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
    console.log(`${mode}: nested production URL, all graphics, portrait fit, safe areas, inventory and reward cycle passed.`);
    await page.close();
  }
} finally {await browser.close(); await new Promise(resolve=>server.close(resolve));}
