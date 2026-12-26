import {synergyHint} from '../synergies.js';
import { REWARD_BY_ID } from '../data.js';
import { copies, evolutions } from '../evolutions.js';
import { LINKS, countElements, linkAvailable } from '../elements.js';
import { sets } from '../sets.js';

export function tradeNotes(run, event, id, known = new Set()) {
  const count = copies(run.items,id);
  const notes = [];
  const forging = event.id === 'forge';
  if (event.id === 'altar') {
    if (evolutions[id] && count > 0 && count < 3) notes.push('Эволюция '+count+'/3 · карта исчезнет');
    if (!count && sets.some(s=>known.has(s.id) && s.items.includes(id) &&
        s.items.every(x=>x===id || run.items.includes(x)))) notes.push('Последняя деталь комплекта');
  }
  if (forging || event.id === 'market') {
    if (count === 2 && forging) notes.push('Успех → '+evolutions[id][0]);
    if (count === 3) notes.push((forging?'Провал → ':'')+'потеря эволюции');
    if (count === 1 && run.activeLink) {
      const link = LINKS.find(x=>x.id===run.activeLink);
      const remaining = run.items.filter(x=>x!==id);
      if (event.reward) remaining.push(event.reward);
      if (link && !linkAvailable(link,countElements(remaining)))
        notes.push((forging?'Провал → ':'')+'пропадёт «'+link.name+'»');
    }
  }
  return notes;
}

const art = {donor:'blood-type',pharmacy:'sturdy-flask',copier:'reissue-scroll'};
const deals = {
  donor:['Пункт сдачи крови','Печенье закончилось.','', 'Забрать'],
  pharmacy:['Ночная аптека','Рецепт не нужен. Тара нужна.','', 'Обменять'],
  copier:['Бюро ксерокопий','Оригинал останется у вас.','Потрать одну заморозку награды и получи копию выбранной вещи.','Копировать'],
  forge:['Кузнец-самоучка','Диплом ещё куется.','75% — получишь ещё одну копию. 25% — потеряешь одну.','Ковать'],
  market:['Барахолка','Торг здесь неуместен.','Выбери, какую вещь отдать за редкий предмет. Заберут одну копию.','Отдать'],
  altar:['Алтарь разработчика','Удалить без возможности отката?','Убери один предмет из будущих наград до конца забега. Собранные копии останутся.','Убрать'],
  loan:['МФО «Быстрые этажи»','Одобряем даже мёртвым.','Легендарный предмет сейчас в обмен на три следующие награды за этажи без босса.','Взять в долг']
};

export function dealScreen(e,icon,run,known){
  const [title,joke,terms,action]=deals[e.id];
  const price = e.id==='donor' ? 'Отдай '+e.bloodCost+' HP (20% максимума) за предмет. Останется '+(run.hero.hp-e.bloodCost)+' HP.' :
    e.id==='pharmacy' ? 'Отдай одну фласку за улучшение. Останется фласок: '+(run.consumables['sturdy-flask']-1)+'.' : terms;
  const banner = art[e.id] ? '<div class="deal-emblem '+e.id+'">'+icon(art[e.id])+'</div>' :
      '<div style="background-image:url(./art/deals.png)" class="deal-art '+e.id+'"></div>';
  const card=(id,i)=>{
    const item=REWARD_BY_ID[id];
    const notes=i===undefined || e.id==='loan' || art[e.id] ? [synergyHint(id,run.items)].filter(Boolean) : tradeNotes(run,e,id,known);
    if(e.id==='copier' && copies(run.items,id)===2) notes.push('Эволюция → '+evolutions[id][0]);
    const stock=i!==undefined && ['market','forge','copier'].includes(e.id) ? ' · в сумке ×'+copies(run.items,id) : '';
    const tag=i===undefined?'div':'button';
    return `<${tag} class="deal-card" ${i===undefined?'':'data-action="deal" data-index="'+i+'"'}>
      <span>${icon(id)}</span><span><small>${i===undefined?'Получишь':action+stock}</small>
      <strong>${item.name}</strong>${item.effect}${notes.map(text=>`<b class="trade-note">${text}</b>`).join("")}</span></${tag}>`;
  };
  return `<section class="archive deal">
    <div class="eyebrow">МЕЖДУ ЭТАЖАМИ · ${e.floor} ↑ ${e.floor+1}</div>
    ${banner}
    <h2>${title}</h2><em>${joke}</em>
    ${e.result ? `<p role="status">${e.result.message}</p>
      <button class="secondary" data-action="event-continue">ДАЛЬШЕ ↑</button>` :
    `<p>${price}</p>${e.id==='market'?card(e.reward):''}
      ${e.choices.map(card).join('')}
      <button class="secondary" data-action="event-skip">ПРОЙТИ МИМО</button>`}
  </section>`;
}
