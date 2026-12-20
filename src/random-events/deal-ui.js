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

const deals = {
  forge:['Кузнец-самоучка','Диплом ещё куется.','75% — получишь ещё одну копию. 25% — потеряешь одну.','Ковать'],
  market:['Барахолка','Торг здесь неуместен.','Выбери, какую вещь отдать за редкий предмет. Заберут одну копию.','Отдать'],
  altar:['Алтарь разработчика','Удалить без возможности отката?','Убери один предмет из будущих наград до конца забега. Собранные копии останутся.','Убрать'],
  loan:['МФО «Быстрые этажи»','Одобряем даже мёртвым.','Легендарный предмет сейчас в обмен на три следующие награды за этажи без босса.','Взять в долг']
};

export function dealScreen(e,icon,run,known){
  const [title,joke,terms,action]=deals[e.id];
  const card=(id,i)=>{
    const item=REWARD_BY_ID[id];
    const notes=i===undefined || e.id==='loan' ? [synergyHint(id,run.items)].filter(Boolean) : tradeNotes(run,e,id,known);
    const stock=i!==undefined && ['market','forge'].includes(e.id) ? ' · в сумке ×'+copies(run.items,id) : '';
    const tag=i===undefined?'div':'button';
    return `<${tag} class="deal-card" ${i===undefined?'':'data-action="deal" data-index="'+i+'"'}>
      <span>${icon(id)}</span><span><small>${i===undefined?'Получишь':action+stock}</small>
      <strong>${item.name}</strong>${item.effect}${notes.map(text=>`<b class="trade-note">${text}</b>`).join("")}</span></${tag}>`;
  };
  return `<section class="archive deal">
    <div class="eyebrow">МЕЖДУ ЭТАЖАМИ · ${e.floor} ↑ ${e.floor+1}</div>
    <div style="background-image:url(./art/deals.png)" class="deal-art ${e.id}"></div>
    <h2>${title}</h2><em>${joke}</em>
    ${e.result ? `<p role="status">${e.result.message}</p>
      <button class="secondary" data-action="event-continue">ДАЛЬШЕ ↑</button>` :
    `<p>${terms}</p>${e.id==='market'?card(e.reward):''}
      ${e.choices.map(card).join('')}
      <button class="secondary" data-action="event-skip">ПРОЙТИ МИМО</button>`}
  </section>`;
}
