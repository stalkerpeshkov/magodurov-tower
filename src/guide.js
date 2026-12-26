import { ALL_REWARDS, REWARD_BY_ID, HEROES, ENEMIES, BOSSES, SPECIAL_BOSSES, BALANCE } from './data.js';
import { scaleEnemy } from './scaling.js';
import { artUrl } from './art.js';
import { evolutions } from './evolutions.js';
import { synergies } from './synergies.js';

const byFloor = (a,b) => a.floor - b.floor;
function creature(entry, floor, boss = false) {
  const stats = {...entry.stats};
  scaleEnemy(stats, floor, boss, BALANCE);
  const schedule = entry.windows ? 'Этажи ' + entry.windows.map(w=>w.join('–')).join(' и ') : entry.every ? `Каждый ${entry.every}-й этаж`
    : entry.floors ? 'Этаж ' + entry.floors.join(' и ') : boss ? `Впервые на ${floor}-м этаже` : `С ${floor}-го этажа`;
  return {...entry, floor, stats, schedule, kind:boss ? 'Босс' : entry.rarity === 'rare' ? 'Редкий' : 'Обычный'};
}

const foes = ENEMIES.map(e=>creature(e,e.minFloor ?? 1)).sort(byFloor);
const bosses = [
  ...BOSSES.map((e,i)=>creature(e,10*(i+1),true)),
  ...SPECIAL_BOSSES.map(e=>creature(e,e.every ?? e.floors[0],true))
].sort(byFloor);

const ranks = {
  common:['Обычные','#dec1ad'], rare:['Редкие','#7be1ee'], legendary:['Легендарные','#ffcf62'],
  cursed:['Проклятые','#ff829d'], mythic:['Мифические','#d7a1ff']
};
const rank = item => item.rarity ?? item.tier ?? 'common';
const items = Object.entries(ranks).flatMap(([key,[kind,color]]) =>
  ALL_REWARDS.filter(item=>rank(item)===key).map(item=>({...item,item:true,kind,color}))
);
const heroes = Object.values(HEROES).map(h=>({...h,kind:h.damageLabel}));
export const guides = {
  bestiary: {title:'Бестиарий', tabs:{
    'Обычные':foes.filter(e=>e.rarity!=='rare'),
    'Редкие':foes.filter(e=>e.rarity==='rare'),
    'Боссы':bosses
  }},
  encyclopedia: {title:'Энциклопедия', tabs:{
    'Предметы':items, 'Герои':heroes, 'Эволюции':items.filter(i=>evolutions[i.id])
  }}
};

function itemNotes(item) {
  const notes=[];
  if(item.cost) notes.push(`<strong>Цена · ${item.cost}</strong>`);
  if(item.heroes) notes.push(item.heroes.map(id=>HEROES[id].name).join(', ')+' · другим героям нужен Учебник ОБЖ');
  if(item.requiresBoss) notes.push('После победы над боссом «'+bosses.find(b=>b.id===item.requiresBoss).name+'» в этом забеге');
  if(item.requiresAny) notes.push('Нужен один из предметов: '+item.requiresAny.map(id=>'«'+REWARD_BY_ID[id].name+'»').join(' или '));
  if(item.requiresItem) notes.push('Нужен предмет «'+REWARD_BY_ID[item.requiresItem].name+'»');
  if(item.minFloor) notes.push('С '+item.minFloor+'-го этажа');
  if(item.unique) notes.push('Можно взять один раз');
  if(item.id==='counts-gift') notes.push(HEROES.succubus.passiveDescription);
  if(item.consumable) notes.push('В начале забега в запасе '+item.consumable.startCount+' шт.');
  const evo=evolutions[item.id];
  if(evo) notes.push(`<b>★ Три копии · ${evo[0]}</b>${evo[1]}`);
  for(const other of items) {
    for(const rule of synergies([item.id,other.id])) {
      notes.push(`<b>✦ ${rule.name} · ${other.name}</b>${rule.description}`);
    }
  }
  return notes.map(s=>`<p>${s}</p>`).join('');
}

function description(e) {
  if(e.item) return `<p>${e.effect}</p>${itemNotes(e)}<i>${e.joke ?? ''}</i>`;
  const stats = ['maxHp','attack','defense','speed'].map((key,i)=>
    `<span>${['HP','Атака','Защита','Атак/с'][i]}<b>${e.stats[key].toLocaleString('ru',{maximumFractionDigits:2})}</b></span>`).join('');
  const text = e.floor ? e.mechanic ?? 'Атакует без особых приёмов.' : e.passiveDescription;
  return `<div class="guide-stats">${stats}</div>
    <small>${e.floor?'Характеристики на '+e.floor+'-м этаже':'Стартовое снаряжение · '+e.equipment.join(', ')}</small>
    <p><b>${e.skillName ?? e.passiveName ?? ''}</b>${text}</p>
    <i>${e.quote ?? e.passiveJoke ?? ''}</i>`;
}

export function createGuide(root,itemIcon,exit) {
  let book, tab, selected, top;
  const art = e=>e.item ? itemIcon(e.id) : `<img src="${artUrl(e.id)}" alt="">`;
  function draw(focus) {
    const {title,tabs}=guides[book];
    const entries=tabs[tab];
    const e=entries[selected];
    const header=`<header><button class="square" data-guide="back" aria-label="Назад">←</button>
      <h2>${title}</h2><small>${e ? (selected+1)+' / '+entries.length : entries.length}</small></header>`;
    const tile = entry=>`<button data-guide="entry" data-id="${entry.id}" style="--edge:${entry.color ?? '#c497b7'}">
      ${art(entry)}<span>${entry.name}${tab==='Эволюции'?`<b>×3 → ${evolutions[entry.id][0]}</b>`:''}</span></button>`;
    const list=()=>tab==='Предметы' ? Object.entries(ranks).map(([key,[label,color]])=>
      `<h3 style="color:${color}">${label}</h3>`+entries.filter(i=>rank(i)===key).map(tile).join('')).join('') : entries.map(tile).join('');
    root.innerHTML=`<section class="guide" aria-label="${title}">${header}`+(e ?
      `<article class="guide-scroll" tabindex="0">
        <div class="guide-art"><button class="square" data-guide="prev" aria-label="Предыдущая карточка">‹</button>
        ${art(e)}<button class="square" data-guide="next" aria-label="Следующая карточка">›</button></div>
        <small style="color:${e.color ?? '#ffd47b'}">${e.kind}${e.schedule?' · '+e.schedule:''}</small>
        <h3 aria-live="polite">${e.name}</h3>${description(e)}</article>` :
      `<nav>${Object.keys(tabs).map(t=>`<button data-guide="tab" aria-pressed="${t===tab}">${t}</button>`).join('')}</nav>
      <div data-tab="${tab}" class="guide-grid guide-scroll ${entries[0].item?'guide-items':''}">${list()}</div>`)+'</section>';
    if(!e) root.querySelector('.guide-grid').scrollTop=top;
    root.querySelector(focus ?? '[data-guide=back]').focus({preventScroll:true});
  }
  return function navigate(button) {
    const action=button.dataset.guide;
    if(action==='back') {
      if(selected==null) return exit(book);
      const id=guides[book].tabs[tab][selected].id;
      selected=null;
      return draw('[data-id="'+id+'"]');
    }
    if(Object.hasOwn(guides,action)) {
      book=action;
      tab=Object.keys(guides[book].tabs)[0];
      selected=null;
      top=0;
      return draw();
    }
    if(action==='tab') {
      tab=button.textContent;
      top=0;
      return draw('[aria-pressed=true]');
    }
    const entries=guides[book].tabs[tab];
    if(action==='entry') {
      top=root.querySelector('.guide-grid').scrollTop;
      selected=entries.findIndex(e=>e.id===button.dataset.id);
      return draw();
    }
    selected=(selected+entries.length+(action==='next'?1:-1))%entries.length;
    draw('[data-guide='+action+']');
  };
}
