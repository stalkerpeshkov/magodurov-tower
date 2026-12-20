import { REWARD_BY_ID } from '../data.js';

const deals = {
  forge:['Кузнец-самоучка','Диплом ещё куется.','75% — получишь ещё одну копию. 25% — потеряешь одну.','Ковать'],
  market:['Барахолка','Торг здесь неуместен.','Выбери, какую вещь отдать за редкий предмет. Заберут одну копию.','Отдать'],
  altar:['Алтарь разработчика','Удалить без возможности отката?','Убери один предмет из будущих наград до конца забега. Собранные копии останутся.','Убрать'],
  loan:['МФО «Быстрые этажи»','Одобряем даже мёртвым.','Легендарный предмет сейчас в обмен на три следующие награды за этажи без босса.','Взять в долг']
};

export function dealScreen(e,icon){
  const [title,joke,terms,action]=deals[e.id];
  const card=(id,i)=>{
    const item=REWARD_BY_ID[id];
    const tag=i===undefined?'div':'button';
    return `<${tag} class="deal-card" ${i===undefined?'':'data-action="deal" data-index="'+i+'"'}>
      <span>${icon(id)}</span><span><small>${i===undefined?'Получишь':action}</small>
      <strong>${item.name}</strong>${item.effect}</span></${tag}>`;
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
