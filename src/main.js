import {offerRoutes,chooseRoute,routeMenu} from './routes.js';
import {pendingPath,choosePath,pathMenu} from './specializations.js';
import {createGuide} from './guide.js';
import './guide.css';
import {chooseCover} from './menu-cover.js';
import {synergyHint} from './synergies.js';
import {openCard} from './result-card.js';
import {applyTrial,trialMenu,dailyChallenge} from './trials.js';
import './trials.css';
import {dealScreen} from './random-events/deal-ui.js';
import './random-events/deals.css';
import {setJournal} from './sets-ui.js';
import {evolutions,copies,evolutionLabel} from './evolutions.js';
import {createBook,summary} from './records.js';
import './records.css';
const journal=createBook();
let recap=journal.track();
import { portraitStyle } from './portraits.js';
import appPackage from '../package.json';
import './style.css';
import './art.css';
import './carousel.css';
import './boss.css';
import {modifierAlert} from './boss-ui.js';
import './second-chance.css';
import './inventory.css';
import './battle-speed.css';
import './battle-hud.css';
import './mobile.css';
import './journey.css';
import './reroll.css';
import './elements.css';
import { itemTag, rewardOffer, elementPanel } from './elements-ui.js';
import './succubus.css';
import './enemy-details.css';
import { enemyDetails } from './enemy-details.js';
import './random-events/event.css';
import {eventScreen,effectStrip,effectDialog,updateReels} from './random-events/ui.js';
import {contract} from './sets.js';
import {menuControls,soundButton,windowButton,syncWindowButton,towerMenu} from './tower-menu.js';
import {openSound,closeSound} from './sound-settings.js';
import {audio} from './audio.js';
import { hasSeenIntro, rememberIntro, introduction, floorTransition } from './journey.js';
import { gameScale } from './viewport.js';
import { inventoryScreen } from './inventory.js';
import { CHARACTER_EFFECTS } from './visual-settings.js';
import { HEROES, REWARD_BY_ID } from './data.js';
import { Run, seededRandom } from './game.js';
import { spriteUrl } from './sprites.js';
import { artUrl } from './art.js';
import { heroSelection, heroAtOffset, heroDetails } from './hero-selection.js';
import { bossIntroduction, bossStatus } from './boss-ui.js';
import { rewardDescription } from './reward-description.js';
import { rewardHealth } from './reward-ui.js';
import { flaskButton, updateFlaskButton } from './consumables-ui.js';
import { browserTelemetry, statisticsNotice, statisticsSettings } from './telemetry/browser.js';
import { secondChanceScreen } from './second-chance.js';
import { createArena } from './arena.js';
import { setupTelegram, toggleFullscreen } from './telegram.js';

const root = document.querySelector('#ui');
document.querySelector('#app').addEventListener('dragstart', event => {
  if (event.target.closest?.('img')) event.preventDefault();
});
const toast = document.querySelector('#toast');
let screen = 'menu', chosenHero = Object.keys(HEROES)[0], run = null, paused = false, transition = false, toastTimer, inventoryOpen = false;
const battleSpeeds = [1, 1.5, 2];
let battleSpeed = 1;
const speedLabel = () => `×${battleSpeed.toLocaleString('ru')}`;
const params = new URLSearchParams(location.search);
const telemetry = browserTelemetry(appPackage.version);
const rng = params.has('seed') ? seededRandom(Number(params.get('seed'))) : Math.random;
document.documentElement.dataset.cleanSprites = String(!CHARACTER_EFFECTS);
const game = createArena();
const arena = () => game.scene.getScene('Arena');
const coverId=chooseCover();
const cover=`<img class="menu-cover ${coverId}" src="${artUrl('menu-' + coverId, 'webp')}" alt="${coverId==="peshik"?"Пешик пожимает плечами и разводит руками":""}">`;
const logo = `<img class="game-logo" src="${artUrl('game-logo')}" alt="Боевая башня магодуров"/>`;
const back = `<button class="square back" data-action="menu" aria-label="В главное меню">←</button>`;
const icon = id => `<img src="${spriteUrl(id)}" class="pixel-character" alt="" draggable="false"/>`;
const itemIcon = id => {
  if (['compound-bow', 'bathrobe', 'selfie-stick', 'succubus-corset'].includes(id)) return `<img class="item-art item-unique" src="${import.meta.env.BASE_URL}art/${id}.svg" alt="" aria-hidden="true"/>`;
  const item = REWARD_BY_ID[id];
  if (item?.art) return `<img class="item-art item-unique" src="${artUrl(item.art)}" alt="" aria-hidden="true"/>`;
  return `<span class="item-art item-${item?.art ?? id}" aria-hidden="true"></span>`;
};
const navigateGuide=createGuide(root,itemIcon,book=>{
  root.innerHTML=towerMenu(armed);
  root.querySelector('[data-guide="'+book+'"]').focus({preventScroll:true});
});
function notify(message) { toast.textContent = message; toast.classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('visible'), 3000); }
function resize() { const scale = gameScale(); document.querySelector('#app').style.transform = `scale(${scale})`; arena()?.resizeResolution(); }
window.addEventListener('resize', resize); window.visualViewport?.addEventListener('resize', resize); window.addEventListener('game-viewport-change', resize); resize(); setupTelegram();
window.addEventListener('game-viewport-change', () => syncWindowButton(root));

function rewardCardBody(item) {
  const completesContract = item.cost && journal.known.has(contract.id) && !run.activeSets.has(contract.id) &&
    contract.items.every(id => id === item.id || run.items.includes(id));
  return `<span class="reward-symbol"><span class="reward-icon">${itemIcon(item.id)}</span>${itemTag(item.id)}</span><span class="reward-copy">${item.tier === 'mythic' ? '<em class="mythic-label">✺ МИФИЧЕСКИЙ</em>' : ''}${item.tier === 'rare' ? `<em class="rare-label">✧ РЕДКИЙ${item.heroes ? ' · ' + item.heroes.map(id => HEROES[id].name.toUpperCase()).join(', ') : ''}</em>` : ''}${item.rarity ? `<em class="rarity-label">${item.rarity === 'legendary' ? '✦ ЛЕГЕНДАРНЫЙ' : '☠ ПРОКЛЯТЫЙ'}</em>` : ''}<b>${item.name}</b><strong>${rewardDescription(item, run.combatHero, run.items)}</strong>${item.cost ? `<span class="reward-cost">${completesContract ? '★ Полный трындец · штрафы первых копий сняты' : 'Цена: '+item.cost}</span>` : ''}<small class="${evolutions[item.id]?'evolution-hint':''}">${synergyHint(item.id,run.items)||evolutionLabel(item,run.items)}</small></span><span class="reward-arrow">›</span>`;
}
function render() {
  audio.scene(screen,run,paused || inventoryOpen);
  root.dataset.screen = screen;
  document.querySelector('#app').dataset.screen = screen;
  const scene = arena();
  if (scene?.background) { scene.show(screen, run); scene.setBattleSpeed(screen === 'battle' ? battleSpeed : 1); }
  if (screen === 'route') { root.innerHTML=routeMenu(run,itemIcon); return; }
  if (screen === 'path') { root.innerHTML=pathMenu(run,itemIcon); return; }
  if (screen === 'menu') {
    root.innerHTML = `${menuControls}${cover}${logo}<div class="menu-bottom"><button class="gold play" data-action="play">▶ &nbsp; ИГРАТЬ</button>${journal.menu()}${statisticsNotice(telemetry)}<div class="version">АВТОБОЙ · ПРЕДМЕТЫ · СОМНИТЕЛЬНАЯ СЛАВА <span>${appPackage.version}${import.meta.env.VITE_ELEMENT_TEST_BUILD === '1' ? '<b class="element-test-version"> · ТЕСТ СТИХИЙ</b>' : ''}</span></div></div>`;
    syncWindowButton(root);
  } else if (screen === 'intro') {
    root.innerHTML = introduction();
  } else if (screen === 'ascent') {
    root.innerHTML = floorTransition(run);
  } else if (screen === 'select') {
    root.innerHTML = heroSelection({ heroes: HEROES, selected: chosenHero, back, icon, itemIcon, trialsEnabled: !armed });
  } else if (screen === 'boss-intro') {
    root.innerHTML = bossIntroduction(run, icon);
  } else if (screen === 'battle') {
    root.innerHTML = `<span class="battle-hud-surface battle-hud-surface--header" aria-hidden="true"></span><span class="battle-hud-surface battle-hud-surface--footer" aria-hidden="true"></span><div class="battle-event-effects">${effectStrip(run)}</div><div class="battle-top"><button class="square" data-action="pause" aria-label="${paused ? 'Продолжить' : 'Приостановить'} бой">${paused ? '▶' : 'Ⅱ'}</button>${run.magic?'<button class="spell-badge" data-action="magic-info">ЗАПРЕТНАЯ МАГИЯ</button>':'<div class="small-title">БОЕВАЯ БАШНЯ <span>МАГОДУРОВ</span></div>'}<div class="battle-controls"><button class="speed-button${battleSpeed > 1 ? ' accelerated' : ''}" data-action="speed" aria-label="Скорость боя ${speedLabel()}. Переключить" title="Скорость боя">${speedLabel()}</button><span class="run-score">♜ ${run.cleared}</span></div></div><header class="floor-heading"><span class="eyebrow">ВЫШЕ ТОЛЬКО САМООЦЕНКА</span><h1>${run.isBoss ? 'БОСС · ' : 'ЭТАЖ '}${run.floor}</h1><p>${run.location.name}</p>${run.enemyRarity === 'rare' ? '<span class="enemy-rarity">✦ РЕДКИЙ ПРОТИВНИК</span>' : ''}</header>${run.isBoss ? '<div class="versus">☠</div>' : ''}<div class="combat-bottom"><div class="health-grid">${health('hero', HEROES[run.heroId].name, run.combatHero)}${health('enemy', (run.elite?'★ ':'')+run.enemyName, run.enemy)}</div><div class="battle-stats">${battleStat('attack', 'Атака', Number(run.combatHero.attack.toFixed(1)).toLocaleString('ru'))}${battleStat('defense', 'Броня', Number(run.combatHero.defense.toFixed(1)).toLocaleString('ru'))}${battleStat('speed', 'Скорость атаки', run.combatHero.speed.toFixed(2))}<span class="battle-stat right"><span class="battle-stat-value">${run.items.length} улучш.</span></span></div>${run.isBoss ? `<div class="modifier-stack" aria-live="polite"></div><div id="boss-state" class="boss-state ${run.boss.skill}">${bossStatus(run)}</div>` : ''}<div class="battle-action-row"><button type="button" class="secondary inventory-button" data-action="inventory" aria-haspopup="dialog">Моя сборка</button>${flaskButton(run, itemIcon, paused || inventoryOpen || transition)}</div><p class="battle-tip">${run.boss?.lines ? run.boss.quote : run.items.length ? REWARD_BY_ID[run.items.at(-1)].joke : 'Удары судьбы тоже считаются ударами.'}</p></div>${paused ? '<div class="pause-overlay">' + windowButton + soundButton + '<span class="eyebrow">БАШНЯ ПОДОЖДЁТ</span><h1>Передышка</h1><p>Бой остановлен.</p><button class="gold" data-action="pause">▶ ПРОДОЛЖИТЬ</button><button class="secondary pause-retreat" data-action="retreat">Закончить забег</button><button class="statistics-link" data-action="privacy">Игровая статистика</button>' + (run.enemyAbility || run.secondSprite || run.elite ? '<button class="secondary" data-action="enemy-info">О противнике</button>' : '') + '</div>' : ''}`;
    syncWindowButton(root);
  } else if (screen === 'random-event') {
    const encounter=run.randomEvents.current;
    root.innerHTML=encounter.choices ? dealScreen(encounter,itemIcon,run,journal.known) : eventScreen(run);syncEventSound();watchSlot();
  } else if (screen === 'reward' || screen === 'event-reward') {
    root.innerHTML = `<div class="overlay-page reward-page ${screen === 'event-reward' ? 'event-jackpot' : ''}"><span class="medallion">♛</span><span class="eyebrow">ЭТАЖ ${run.cleared} ${run.skippedFloor ? 'ПРОПУЩЕН' : 'ПРОЙДЕН'}</span><h1>${screen === 'event-reward' ? 'Любимчик башни' : run.skippedFloor ? 'Судьбу удалось обойти!' : run.isBoss ? 'Босс повержен!' : 'Жив? Держи подарок.'}</h1><p class="subheading">${screen === 'event-reward' ? 'Гоблин уволен. Автомат отправлен на проверку. Выбери одну легендарную награду!' : run.fortuneReward ? 'Улыбка фортуны: редкие и легендарные находки' : run.skippedFloor && run.isBoss ? 'Бой с боссом пропущен — легендарная награда гарантирована' : run.isBoss ? 'Легендарная награда гарантирована — выбери одну карточку' : run.elite ? 'Элита повержена! Выбери награду' : run.routeReward==='cursed' ? 'Катакомбы предлагают проклятие' : run.cleared % 5 === 0 ? 'Особая находка! Выбери одну из трёх наград' : 'Выбери одно улучшение на этот забег'}</p>${rewardHealth({...run,hero:run.combatHero})}${effectStrip(run)}<div class="reward-list">${run.offers.map((item, i) => rewardOffer(run, item, i, rewardCardBody(item))).join('')}</div><button class="reroll-button" data-action="reroll" data-reward-version="${run.rewardVersion}" ${screen !== 'event-reward' && run.availableRerolls ? '' : 'disabled'}><span class="reroll-icon" aria-hidden="true">↻</span><span>${run.effects.has('random_hates_you') && !run.isBoss ? 'РЭРОЛЛы временно недоступны' : run.availableRerolls ? `РЭРОЛЛ * х${run.availableRerolls}` : 'РЭРОЛЛов не осталось'}</span></button><p class="reroll-note">Запас общий для всех этажей этого забега</p><span class="reroll-status" role="status">Осталось рэроллов: ${run.availableRerolls}</span><p class="footnote">${run.items.includes('safety-textbook') ? 'Мультикласс: доступны предметы всех классов.' : 'Башня растёт. Надеемся, ты тоже.'}</p></div>`;
  } else if (screen === 'second-chance') {
    root.innerHTML = secondChanceScreen(run, icon);
  } else if (screen === 'defeat') {
    root.innerHTML = summary(run,recap,itemIcon,journal.note());
  }
  if (screen === 'battle' && inventoryOpen) {
    root.insertAdjacentHTML('beforeend', inventoryScreen(run, itemIcon, journal.known));
    root.querySelector('[data-action=close-inventory]')?.focus({ preventScroll: true });
  }
}
const battleStatIcons = {
  attack: '<path d="M2 2l3.1 1 6.4 6.4 1.5-1.5 1.1 1.1-1.5 1.5 1.5 1.5-1.5 1.5-1.5-1.5-1.5 1.5-1.1-1.1 1.5-1.5L3 5.1 2 2Zm12 0-1 3.1-3.1 3.1-1.1-1.1L11 3l3-1ZM6.5 9.5l1.1 1.1-1.2 1.2 1.5 1.5-1.1 1.1-1.5-1.5-1.5 1.5-1.5-1.5 1.5-1.5-1.5-1.5 1.1-1.1 1.5 1.5 1.6-1.3Z"/>',
  defense: '<path d="M8 1 15 6.2 12.4 14.6H3.6L1 6.2 8 1Z"/>',
  speed: '<path d="M9.5.5 2 9.3h5.4l-.9 6.2L14 6.6H8.6l.9-6.1Z"/>',
};
const battleStat = (kind, label, value) => `<span class="battle-stat"${kind === 'speed' ? ' data-attack-speed' : ''}><svg class="battle-stat-icon" viewBox="0 0 16 16" focusable="false" role="img" aria-label="${label}">${battleStatIcons[kind]}</svg><span class="battle-stat-value">${value}</span></span>`;
function health(id, name, stats) {
  const actor = id === 'hero' ? run.heroId : run.enemySpriteId;
  const image = actor === 'boss-vice-city-duo'
    ? `<img src="${spriteUrl('boss-vice-city-duo-portrait')}" style="inset:0;width:100%;height:100%;object-fit:cover;transform:none" alt=""/>`
    : `<img src="${spriteUrl(actor)}" style="${portraitStyle(actor)}" alt=""/>`;
  const portrait = id === 'enemy' && (run.enemyAbility || run.secondSprite || run.elite) ? `<button class="hud-portrait enemy-info-button" data-action="enemy-info" aria-label="Способность противника: ${name}" title="О противнике">${image}<span class="enemy-info-mark" aria-hidden="true">ⓘ</span></button>` : `<span class="hud-portrait">${image}</span>`;
  const wanted = id === 'enemy' && run.boss?.skill === 'wanted_level';
  const stars = wanted ? '<span class="wanted-stars" role="img" aria-label="Розыск ' + run.wantedLevel + ' из 5">' +
    Array.from({length:5}, (_,i) => '<i class="' + (i < run.wantedLevel ? 'gold-star' : '') + '"></i>').join('') + '</span>' : '';
  return `<div class="health-card${wanted?' duo-card':''}">${portrait}<b>${name}</b>${stars}<div class="health-track"><div id="${id}-bar" style="width:${stats.hp / stats.maxHp * 100}%"></div><span id="${id}-hp">${stats.hp} / ${stats.maxHp}</span></div></div>`;
}
function updateHealth() {
  const speed=root.querySelector('[data-attack-speed]');
  if(speed && (run.heroId==='archer'||run.boss?.skill==='ruthless_rebalance')){
    speed.querySelector('.battle-stat-value').textContent=run.combatHero.speed.toFixed(2);
    speed.style.color=run.heroId==='archer' && run.enemy.heroAttackCycles>=10?'#9cff84':'';
  }
  root.querySelector('.health-card .hud-portrait')?.classList.toggle('enraged',run.heroId==='barbarian' && run.hero.hp<run.combatHero.maxHp*.35);
 const host=root.querySelector('.battle-event-effects');if(host){const key=JSON.stringify(run.effects.snapshot());if(host.dataset.key!==key){host.dataset.key=key;host.innerHTML=effectStrip(run);}}  updateFlaskButton(root.querySelector('[data-action=use-flask]'), run, paused || inventoryOpen || transition); for (const id of ['hero', 'enemy']) { const stats = id === 'hero' ? run.combatHero : run.enemy; const bar = document.getElementById(`${id}-bar`); if (bar) { bar.style.width = `${stats.hp / stats.maxHp * 100}%`; document.getElementById(`${id}-hp`).textContent = `${stats.hp} / ${stats.maxHp}`; } } }
function nextFloor(animate = false, allowEvent = animate) {
  if(pendingPath(run)){screen='path';transition=false;render();return;}
  if(animate && offerRoutes(run)){screen='route';transition=false;render();return;}
  if(allowEvent && run.state==='ready' && run.randomEvents.offer()){screen='random-event';transition=false;paused=false;render();audio.play('spawn');return;}
  inventoryOpen = false; paused = false; transition = false;
  run.startFloor();
  if (!animate) { screen = run.state; render(); return; }
  const climbingRun = run;
  transition = true; screen = 'ascent'; render();
  setTimeout(() => {
    if (run !== climbingRun || screen !== 'ascent') return;
    screen = run.state; transition = false; render();
  }, 600);
}
function syncEventSound(){const b=root.querySelector('[data-action=event-sound]');if(b)b.textContent=audio.muted?'Звук: выкл':'Звук: вкл';}
let eventTimer=null,eventStopKey='',eventStops=new Set();
function watchSlot(){clearTimeout(eventTimer);const activeRun=run,e=run?.randomEvents.current;if(e?.status!=='spinning')return;if(eventStopKey!==e.instanceId){eventStopKey=e.instanceId;eventStops.clear();}eventTimer=setTimeout(()=>{if(run!==activeRun||screen!=='random-event')return;const now=Date.now();updateReels(root,e,now);[2400,3100,4000].forEach((at,n)=>{if(now>=e.finishAt-4000+at&&!eventStops.has(n)){eventStops.add(n);audio.play('stop');}});if(run.randomEvents.settle(now)){audio.duck(1);audio.play(e.result.category);screen=run.state;render();}else watchSlot();},100);}
function closeEffectInfo(){const b=root.querySelector('[data-action=effect-close]');if(!b)return;paused=b.dataset.wasPaused==='true';root.querySelector('.event-effect-dialog')?.remove();audio.scene(screen,run,paused);}
function changeHero(offset) {
  if (screen !== 'select') return;
  const focusAction = document.activeElement?.dataset.action;
  const focusCarousel = document.activeElement?.classList.contains('hero-carousel');
  audio.play('hero');
  chosenHero = heroAtOffset(Object.keys(HEROES), chosenHero, offset);
  render();
  if (focusAction === 'hero-prev' || focusAction === 'hero-next') root.querySelector(`[data-action="${focusAction}"]`)?.focus({ preventScroll: true });
  else if (focusCarousel) root.querySelector('.hero-carousel')?.focus({ preventScroll: true });
}
let swipe = null;
root.addEventListener('pointerdown', event => {
  if (screen !== 'select' || !event.target.closest('.hero-carousel') || event.target.closest('button') || !event.isPrimary || event.button !== 0) return;
  swipe = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
});
root.addEventListener('pointerup', event => {
  const begin = swipe; swipe = null;
  if (!begin || begin.pointerId !== event.pointerId || screen !== 'select') return;
  const dx = event.clientX - begin.x, dy = event.clientY - begin.y;
  if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.3) changeHero(dx < 0 ? 1 : -1);
});
root.addEventListener('pointercancel', () => { swipe = null; });
root.addEventListener('keydown', event => {
  if(root.querySelector('.event-effect-dialog')&&['Escape','Tab'].includes(event.key)){event.preventDefault();if(event.key==='Escape')closeEffectInfo();else root.querySelector('[data-action=effect-close]')?.focus();return;}
  if(event.key==='Escape' && root.querySelector('.guide')){event.preventDefault();root.querySelector('[data-guide=back]').click();return;}
  if(event.key==='Escape' && root.querySelector('.tower-panel') && !root.querySelector('.privacy-overlay')){event.preventDefault();root.querySelector('[data-action=tools-close]').click();return;}
  if (root.querySelector('.privacy-overlay')) {
    if (event.key === 'Escape') { event.preventDefault(); root.querySelector('.privacy-overlay').remove(); root.querySelector('[data-action=privacy]')?.focus(); }
    if (event.key === 'Tab') { const buttons = [...root.querySelectorAll('.privacy-panel button')]; const first = buttons[0], last = buttons.at(-1); if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); } }
    return;
  }
  if (root.querySelector('.hero-details-overlay') && ['Escape', 'Tab'].includes(event.key)) { event.preventDefault(); if (event.key === 'Escape') { root.querySelector('.hero-details-overlay').remove(); root.querySelector('[data-action=hero-info]')?.focus(); } else root.querySelector('[data-action=close-hero-info]').focus(); return; }
  if (root.querySelector('.enemy-info-overlay') && ['Escape', 'Tab'].includes(event.key)) { event.preventDefault(); if (event.key === 'Escape') closeEnemyInfo(); else root.querySelector('[data-action=close-enemy-info]')?.focus(); return; }
  if (inventoryOpen && event.key === 'Escape') { event.preventDefault(); closeInventory(); return; }
  if (inventoryOpen && event.key === 'Tab') {
    const buttons = [...root.querySelectorAll('.inventory-panel button')];
    const first = buttons[0], last = buttons.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    return;
  }
  if (screen !== 'select' || !event.target.closest('.hero-carousel')) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); changeHero(event.key === 'ArrowLeft' ? -1 : 1); }
});
function closeEnemyInfo() { const button = root.querySelector('[data-action=close-enemy-info]'); if (!button) return; paused = button.dataset.wasPaused === 'true'; render(); root.querySelector('[data-action=enemy-info]')?.focus({preventScroll:true}); }
function closeInventory() { inventoryOpen = false; render(); root.querySelector('[data-action=inventory]')?.focus({ preventScroll: true }); }
import {codes,collection,applyCode,chooseStarter,discover,rarities,rollCode} from './secrets.js';
import './secrets.css';
const book=collection();
let armed=null, found=null;
const spellButton=(action,text,id='')=>`<button type="button" data-action="${action}" data-spell="${id}">${text}</button>`;
function spellCard(c,activate=false,history=false){
 const stats=history&&book.known.get(c.id);
 const [rank,color]=rarities[c.rank];
 return `<article class="spell-card" style="--rank:${color}">${itemIcon(c.icon)}<small>${rank}</small><h3>${c.name}</h3>
 <code>${c.text}</code><p>${c.effect}</p><i>${c.description}</i>
 ${stats?`<small class="spell-history">${stats.source==='found'?'Найден':'Введён'} · ${new Date(stats.first).toLocaleDateString('ru-RU')} · Находок: ${stats.found} · Использований: ${stats.used}</small>`:''}
 <div>${spellButton('copy-code','Скопировать код',c.id)}${activate?spellButton('arm-code','Активировать',c.id):''}</div></article>`;
}
function panel(title,body,red=false){
 root.innerHTML=`<section class="spells ${red?'forbidden':''}"><h2>✦ ${title} ✦</h2>${body}<output role="status"></output></section>`;
}
function library(){
 panel('Запретные коды башни',`<p>Некоторые законы башни существуют исключительно для того, чтобы их нарушать.</p>
 <form id="spell-form"><input maxlength="40" aria-label="Секретный код" placeholder="Введи секретный код" spellcheck="false" autocomplete="off"><button>Активировать</button></form>
 ${armed?'<b>На следующий забег</b>'+spellCard(armed,false,true)+spellButton('disarm','Отключить код'):''}
 ${spellButton('close-library','В главное меню')}
 <h3>Коллекция · ${book.known.size} из ${codes.length}</h3>
 ${codes.filter(c=>book.known.has(c.id)&&c!==armed).map(c=>spellCard(c,true,true)).join('')}`);
}
function tell(message){
 const out=root.querySelector('.spells output');
 if(out)out.textContent=message;
}
function activate(code){
 if(!code){
   audio.play('badCode');
   tell(['Башня не знает такого заклинания','Магический синтаксис нарушен','Гоблины отказываются принимать этот код','Попробуй ещё раз. Только убедительнее','Ошибка 404: магия не найдена'][Math.floor(Math.random()*5)]);
   return;
 }
 book.note(code,'entered');
 armed=code;
 telemetry.activateCode(code,book.known.get(code.id).found?'found':'entered');
 audio.play('unlockCode');
 library();
}
root.addEventListener('submit',e=>{
 if(e.target.id!=='spell-form')return;
 e.preventDefault();audio.unlock();activate(book.find(e.target.querySelector('input').value));
});
function launch(){
 telemetry.begin(run);
 if(run.magic)audio.play('magicStart');
 nextFloor();
}
function startDaily(date){
 const today=dailyChallenge();
 if(date!==today.date){
   screen='select';
   root.innerHTML=trialMenu(chosenHero,itemIcon,journal.best);
   notify('Начался новый день. Проверь условия испытания.');
   return;
 }
 start(null,today.trial.id,today);
}

function start(code=null,trial=null,daily=null){
 if(run)telemetry.finish(run,'restarted');
 recap=journal.track();
 run=new Run(daily?.heroId ?? chosenHero,daily ? seededRandom(daily.seed) : rng,(...args)=>{ telemetry.observe(...args); recap.observe(...args); if(args[0]==='set_completed') notify('✦ Комплект «'+args[1].name+'» собран!'); });
 armed=null;
 if(trial)applyTrial(run,trial);
 run.daily=daily;
 if(code){
   const entry=book.known.get(code.id);
   applyCode(run,code,entry.found?'found':'entered');
   book.note(code,'used');
   if(run.state==='starter'){
     panel('Выбери легенду', '<p>Один предмет перед первым боем</p><div class="reward-list">'+run.offers.map(item=>`<button class="reward-card reward-legendary" data-action="take-starter" data-spell="${item.id}">${rewardCardBody(item)}</button>`).join('')+'</div>');
     return;
   }
 }
 launch();
}
function secretAction(action,id){
 const c=codes.find(x=>x.id===id);
 switch(action){
 case 'secrets':library();break;
 case 'close-library':render();break;
 case 'disarm':armed=null;library();break;
 case 'arm-code':if(c&&book.known.has(id))activate(c);break;
 case 'copy-code':
   if(c&&book.known.has(id))Promise.resolve().then(()=>navigator.clipboard.writeText(c.text)).then(()=>tell('Код скопирован'),()=>tell('Выдели код или запиши его с экрана'));
   break;
 case 'coded':if(armed)start(armed);break;
 case 'plain':start();break;
 case 'take-starter':{
   if(chooseStarter(run,id))launch();
   break;
 }
 case 'resume-climb':
   if(found){
        if(import.meta.env.DEV)delete window.forceSpell;found=null;if(run.state==='reward')render();else nextFloor(true)}
   break;
 case 'magic-info':
   if(transition||paused||inventoryOpen||!run?.magic)break;
   paused=true;audio.scene(screen,run,true);
   panel('Запретная магия',spellCard(codes.find(x=>x.id===run.magic.id))+spellButton('exit-magic','Продолжить'));
   break;
 case 'exit-magic':paused=document.hidden;render();break;
 default:return false;
 }
 return true;
}

root.addEventListener('pointerdown',()=>audio.unlock(),{passive:true});
root.addEventListener('click', event => {
  if(event.target.matches('.tower-shade')){root.querySelector('[data-action=tools-close]').click();return;}
  const target = event.target.closest('button');
  if (!target) return;
  audio.unlock();
  if(target.dataset.guide){audio.play('click');navigateGuide(target);return;}
  if(secretAction(target.dataset.action,target.dataset.spell))return;
  if(target.dataset.action==='sound'){audio.play('click');openSound(root);return;}
  if(target.dataset.action==='sound-close'){audio.play('click');closeSound(root);return;}
  if(!target.dataset.reward && !['hero-next','hero-prev','revive','use-flask','reroll','event-spin','event-sound'].includes(target.dataset.action)) audio.play('click');
  if(target.dataset.effect){const wasPaused=paused;paused=true;audio.scene(screen,run,true);root.insertAdjacentHTML('beforeend',effectDialog(run,target.dataset.effect));const b=root.querySelector('[data-action=effect-close]');if(b){b.dataset.wasPaused=String(wasPaused);b.focus();}return;}
  if (target.dataset.reward && ['reward','event-reward'].includes(screen)) {
    const id=target.dataset.reward;
    const before=copies(run.items,id);
    if (run.chooseReward(target.dataset.reward, Number(target.dataset.rewardVersion))) {
      if(evolutions[id] && before<3 && copies(run.items,id)>=3) notify('★ '+evolutions[id][0]+' · '+evolutions[id][1]);
      found=discover(run,book,import.meta.env.DEV?window.forceSpell:undefined);
      if(found){
        const {code,fresh}=found;
        audio.play(['secret','secret','secret','secretGold','secretRed'][code.rank]);
        panel('ОБНАРУЖЕН ЗАПРЕТНЫЙ КОД','<b>'+(fresh?'Новый код!':'Уже известный код')+'</b>'+spellCard(code)+'<p>Для следующего забега</p>'+spellButton('resume-climb','Продолжить восхождение'),code.rank===4);
        return;
      }
      const rarity=REWARD_BY_ID[id]?.rarity;
      audio.play(['legendary','cursed'].includes(rarity)?rarity:'click');
      if (run.state === 'reward') { transition = false; render(); }
      else nextFloor(true);
    }
    return;
  }
  switch (target.dataset.action) {
    case 'route':
      if(screen==='route' && chooseRoute(run,target.dataset.route)){
        if(run.state==='random-event'){screen=run.state;render();audio.play('spawn')}
        else nextFloor(true,false)
      }
      break;
    case 'path': if(screen==='path' && choosePath(run,target.dataset.path)) nextFloor(true); break;
    case 'effect-close': closeEffectInfo();break;
    case 'event-spin': if(run?.randomEvents.accept()){audio.play('lever');audio.play('spin');audio.duck(.35);render();}break;
    case 'deal': if(run?.randomEvents.choose(Number(target.dataset.index)))render();break;
    case 'event-skip': if(run?.randomEvents.skip()){audio.duck(1);nextFloor(true);}break;
    case 'event-continue': if(run?.randomEvents.continue()){audio.duck(1);nextFloor(true);}break;
    case 'event-sound': audio.toggle();syncEventSound();break;
    case 'sets': root.innerHTML=setJournal(journal.known,itemIcon); break;
    case 'records': root.innerHTML=journal.panel(); break;
    case 'records-close': render(); break;
    case 'privacy': if (screen === 'battle') { paused = true; render(); } if (!root.querySelector('.privacy-overlay')) { root.insertAdjacentHTML('beforeend', statisticsSettings(telemetry)); root.querySelector('.privacy-panel button')?.focus(); } break;
    case 'privacy-close': root.querySelector('.privacy-overlay')?.remove(); root.querySelector('[data-action=privacy]')?.focus(); break;
    case 'telemetry-on': case 'telemetry-off': telemetry.setPreference(target.dataset.action === 'telemetry-on' ? 'enabled' : 'disabled'); render(); notify(target.dataset.action === 'telemetry-on' ? 'Статистика включена со следующего забега.' : 'Статистика отключена. Местная очередь удалена.'); break;
    case 'use-flask': {
      if (screen !== 'battle' || paused || inventoryOpen || transition || document.hidden) break;
      const healed = run.useConsumable('sturdy-flask');
      if (healed) { audio.play('flask'); arena()?.heal(healed); updateHealth(); }
      break;
    }
    case 'freeze': {
      const index = Number(target.dataset.index);
      const version = Number(target.dataset.rewardVersion);
      const unfreeze = target.getAttribute('aria-pressed') === 'true';
      if (screen === 'reward' && (unfreeze ? run.unfreeze(index, version) : run.freeze(index, version))) {
        render();
        const focus = root.querySelector(`[data-action=freeze][data-index="${index}"]`) ?? root.querySelectorAll('[data-reward]')[index];
        focus?.focus({ preventScroll: true });
      }
      break;
    }
    case 'select-link': {
      const id = target.dataset.link;
      if (inventoryOpen && screen === 'battle' && run.selectLink(id)) {
        root.querySelector('.element-panel').outerHTML = elementPanel(run);
        root.querySelector(`[data-link="${id}"]`)?.focus({ preventScroll: true });
      }
      break;
    }
    case 'reroll': if (screen === 'reward' && run?.rerollRewards(Number(target.dataset.rewardVersion))) { audio.play('reroll'); render(); const button = root.querySelector('[data-action=reroll]'); (button.disabled ? root.querySelector('[data-reward]') : button)?.focus({ preventScroll: true }); } break;
    case 'speed': {
      if (screen !== 'battle' || transition) break;
      battleSpeed = battleSpeeds[(battleSpeeds.indexOf(battleSpeed) + 1) % battleSpeeds.length];
      target.textContent = speedLabel();
      target.setAttribute('aria-label', `Скорость боя ${speedLabel()}. Переключить`);
      target.classList.toggle('accelerated', battleSpeed > 1);
      arena()?.setBattleSpeed(battleSpeed);
      break;
    }
    case 'enemy-info': if (screen === 'battle' && !transition && !root.querySelector('.enemy-info-overlay')) { const wasPaused = paused; paused = true; render(); run.enemyPortraitUrl = spriteUrl(run.enemySpriteId); root.insertAdjacentHTML('beforeend', enemyDetails(run, wasPaused)); root.querySelector('[data-action=close-enemy-info]')?.focus({preventScroll:true}); } break;
    case 'close-enemy-info': closeEnemyInfo(); break;
    case 'inventory': if (screen === 'battle' && !transition) { inventoryOpen = true; render(); } break;
    case 'close-inventory': closeInventory(); break;
    case 'revive': if (run?.revive()) { audio.play('revive'); transition = false; paused = false; screen = run.state; render(); } break;
    case 'accept-death': if (run?.declineRevive()) { screen = 'defeat'; render(); } break;
    case 'boss-fight': if (run?.beginBossFight()) { screen = 'battle'; render(); } break;
    case 'hero-info': if (screen === 'select' && !root.querySelector('.hero-details-overlay')) { root.insertAdjacentHTML('beforeend', heroDetails(HEROES[chosenHero])); root.querySelector('[data-action=close-hero-info]')?.focus({ preventScroll: true }); } break;
    case 'close-hero-info': root.querySelector('.hero-details-overlay')?.remove(); root.querySelector('[data-action=hero-info]')?.focus({ preventScroll: true }); break;
    case 'hero-prev': changeHero(-1); break;
    case 'hero-next': changeHero(1); break;
    case 'fullscreen': toggleFullscreen(notify); break;
    case 'tools':
      root.innerHTML=towerMenu(armed);
      root.querySelector('[data-action=secrets]').focus({preventScroll:true});
      break;
    case 'tools-close':
      render();
      root.querySelector('[data-action=tools]').focus({preventScroll:true});
      break;
    case 'play': screen = hasSeenIntro() ? 'select' : 'intro'; run = null; render(); break;
    case 'intro-continue': if (screen === 'intro') { rememberIntro(); screen = 'select'; render(); root.querySelector('[data-action=start]')?.focus({ preventScroll: true }); } break;
    case 'trials':
      if(screen==='select'&&!armed){
        root.innerHTML=trialMenu(chosenHero,itemIcon,journal.best);
        root.querySelector('.trial-card').focus({preventScroll:true});
      }
      break;
    case 'trial-back': render(); root.querySelector('.trial-open')?.focus(); break;
    case 'result-card':
      if(screen==='defeat'){
        toast.classList.remove('visible');
        openCard(root,run,recap,notify);
      }
      break;
    case 'daily-run': if(screen==='select'&&!armed)startDaily(target.dataset.date); break;
    case 'trial-run': if(screen==='select'&&!armed)start(null,target.dataset.trial); break;
    case 'start': case 'retry':
      if(target.dataset.action==='retry'&&run?.daily){ startDaily(run.daily.date); break; }
      if(target.dataset.action==='retry'&&run?.trial){ start(null,run.trial.id); break; }
      if(armed)panel('ЗАПРЕТНАЯ МАГИЯ',spellCard(armed)+'<p>Этот забег не учитывается в обычном рейтинге башни.</p>'+spellButton('coded','Начать с кодом')+spellButton('plain','Начать обычный забег'));
      else start();
      break;
    case 'menu': if (run) telemetry.finish(run, 'menu_exit'); screen = 'menu'; run = null; transition = false; render(); break;
    case 'pause': paused = !paused; render(); break;
    case 'retreat': recap.observe('retreat',{},run); if(run.modifiers) run.finishCombatStats('retreat'); else run.finishStars('retreat'); telemetry.finish(run, 'retreat'); run.state = 'defeat'; screen = 'defeat'; render(); break;
  }
});
game.events.on('arena-ready', () => { if (!root.querySelector('.spells')) render(); });
game.events.on('game-step', delta => {
  if (screen !== 'battle' || paused || document.hidden || transition || inventoryOpen) return;
  recap.seconds+=Math.min(delta,0.1);
  telemetry.frame(run, Math.min(delta, 0.1), Math.min(delta, 0.1) * battleSpeed);
  const previousSprite = run.enemySpriteId;
  const events = run.tick(Math.min(delta, 0.1) * battleSpeed);
  if (previousSprite !== run.enemySpriteId) {
    arena().enemySprite.setTexture(run.enemySpriteId);
    const portrait = root.querySelector('.enemy-info-button img');
    if (portrait) {
      portrait.src = spriteUrl(run.enemySpriteId);
      portrait.style.cssText = portraitStyle(run.enemySpriteId);
    }
  }
  for (const event of events) {
    if (event.type === 'hit') arena().hit(event);
    else if (event.type==='edition'||event.type==='patch') {
      modifierAlert(root,event);
      if (events.find(e=>e.type===event.type)===event) {
        arena().modifierFlash(event.type==='patch');
        audio.play(event.type);
      }
    }
    else if (event.type === 'wanted') {
      const stars = root.querySelector('.wanted-stars');
      stars.children[event.level - 1].classList.add('gold-star','just-earned');
      stars.setAttribute('aria-label', 'Розыск ' + event.level + ' из 5');
      const max = event.level === 5;
      audio.play(max ? 'mostWanted' : 'wanted');
      const message = document.createElement('span');
      message.className = 'wanted-alert';
      message.textContent = max ? 'ОСОБО ОПАСНЫ' : 'Уровень розыска повышен!';
      message.addEventListener('animationend', () => message.remove(), {once:true});
      root.querySelector('#boss-state').after(message);
    }
    else if (event.type === 'console-delay') { arena().consoleGlitch(); audio.play('glitch'); }
    else if (event.type === 'heal') arena().heal(event.amount,'hero',event.toy);
    else if (event.type === 'enemy-heal') { arena().heal(event.amount, 'enemy'); if (event.revived) arena().bossEffect({type:'rage'}); }
    else if (event.type === 'shield' || event.type === 'rage') arena().bossEffect(event);
  }
  updateHealth();
  const bossState = document.getElementById('boss-state');
  if (bossState) {
    const status=bossStatus(run);
    if (bossState.textContent!==status) {
      if (run.modifiers?.active) {
        const symbol=document.createElement('span');
        symbol.className='patch-symbol';
        symbol.textContent=status[0];
        bossState.replaceChildren(symbol,status.slice(1));
      } else bossState.textContent=status;
    }
    bossState.classList.toggle('patch-active',Boolean(run.modifiers?.active));
    if (import.meta.env.DEV && params.has('vice') && run.hasStar) {
      bossState.textContent += ' · ШЕСТАЯ ЗВЕЗДА +' + run.starBonus + '%';
    }
  }
  if (run.state !== 'battle') {
    transition = true;
    const endingRun = run;
    setTimeout(() => { if (run !== endingRun || screen !== 'battle') return; if(run.state==='ready'){notify('Награда ушла в счёт долга');nextFloor(true,false);return;}screen = run.state; transition = false; render(); }, 650);
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && ((screen === 'battle' && !transition) || screen === 'ascent')) { paused = true; if (screen === 'battle') render(); } });
window.addEventListener('error', () => notify('Возникла ошибка. Обнови страницу, чтобы начать заново.'));
game.events.on('asset-error', () => notify('Не удалось загрузить фон. Игра продолжится с запасным оформлением.'));
render();

window.addEventListener('game-background', () => { if ((screen === 'battle' && !transition) || screen === 'ascent') { paused = true; if (screen === 'battle') render(); } });

window.addEventListener('pagehide', () => { if (run) telemetry.save(run); telemetry.flush(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && run) telemetry.save(run); else telemetry.flush(); });

if(import.meta.env.DEV && import.meta.env.VITE_ELEMENT_TEST_BUILD !== '1' && !params.has('special'))void import('./random-events/dev.js').then(({installEventDevTools})=>installEventDevTools({getRun:()=>run,start,show:()=>{screen=run.state;transition=false;paused=false;render();}}));

if (import.meta.env.DEV && ['80','90'].includes(params.get('special'))) {
  const hero=params.get('hero');
  run=new Run(Object.hasOwn(HEROES,hero)?hero:'barbarian',rng);
  Object.assign(run.hero,{maxHp:12000,hp:12000,attack:95,defense:0,speed:1.5});
  run.cleared=Number(params.get('special'))-1;
  run.startFloor();
  window.specialTest=run;
  screen=run.state;
  render();
}
if (import.meta.env.DEV && params.has('vice')) {
  const hero = params.get('hero');
  run = new Run(Object.hasOwn(HEROES,hero) ? hero : 'barbarian', rng);
  Object.assign(run.hero, {hp:6000,maxHp:6000,attack:40,defense:0,speed:1});
  if (params.has('star')) run.applyReward(REWARD_BY_ID.sixth_star);
  run.cleared = 69;
  run.startFloor();
  window.viceTest = run;
  screen = run.state;
  render();
}
if (import.meta.env.DEV && params.has('vaitran')) {
  const hero = params.get('hero');
  if (Object.hasOwn(HEROES,hero)) chosenHero = hero;
  run = new Run(chosenHero, rng);
  Object.assign(run.hero, {hp:520,maxHp:520,attack:85,defense:26,
    speed:Math.min(20, Math.max(.1, Number(params.get('speed')) || 2))});
  run.cleared = 49;
  run.startFloor();
  screen = run.state;
  window.vaitranTest = run;
  render();
}

if(import.meta.env.DEV){
 if (params.get('element_test') === 'reward') {
   run = new Run('barbarian', rng);
   for (const id of ['axe', 'armor', 'boots', 'axe', 'heart', 'boots']) run.applyReward(REWARD_BY_ID[id]);
   run.cleared = 6;
   run.startFloor();
   run.enemy.hp = 0;
   run.completeFloor();
   run.offers = ['elven-bread', 'hustle-socks', 'axe'].map(id => REWARD_BY_ID[id]);
   screen = run.state;
   render();
 }
 window.secretDebug={
  clear:()=>{book.clear();armed=null;if(root.querySelector('#spell-form'))library()},
  run:()=>run,
  test(text,hero='barbarian'){if(!HEROES[hero]||!book.find(text))return;chosenHero=hero;activate(book.find(text));start(armed)},
  milestone(floor=50,rank,text){
   window.forceSpell=book.find(text)??rollCode(Math.random,rank);
   run=new Run(chosenHero,rng);run.cleared=floor-1;run.startFloor();run.beginBossFight();
   run.enemy.hp=0;run.completeFloor();screen='reward';render()
  }
 };
}
