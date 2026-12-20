import { HEROES, REWARD_BY_ID } from './data.js';

export const trials = [
  {id:'blood',name:'Донор поневоле',items:['rust-grater','surgeon'],
   boon:'Кровотечение каждое 4-е попадание', cost:'Эффективность лечения −25%', healing:.75},
  {id:'fire',name:'Техника небезопасности',items:['kid-matches','fuel-can'],
   boon:'20% на поджог, урон горения +50%',cost:'Получаемый прямой урон +15%',incoming:1.15},
  {id:'poison',name:'Срок вышел',items:['bad-yogurt','culture'],
   boon:'Каждое попадание копит яд до 8 доз',cost:'Урон прямых атак −15%',outgoing:.85},
  {id:'thorns',name:'Колючий характер',items:['spike-sweater','wire'],
   boon:'Возвращаешь 20% прямого урона',cost:'Скорость атаки −15%',speed:.85}
];

export function applyTrial(run,id){
  const trial=trials.find(t=>t.id===id);
  if(!trial || run.mode!=='normal' || run.state!=='ready' || run.floor || run.cleared || run.items.length)return false;
  run.mode='trial';
  run.trial=trial;
  for(const item of trial.items)run.applyReward(REWARD_BY_ID[item]);
  return true;
}

export function trialMenu(heroId,icon,best){
  return `<section class="archive trials" aria-label="Испытания">
    <h2>Испытания</h2><b>${HEROES[heroId].name}</b>
    <div>Выбери пару предметов, чтобы начать забег.<br>Штраф действует до конца забега.</div>
    ${trials.map(t=>`<button class="trial-card" data-action="trial-run" data-trial="${t.id}">
      <span class="trial-art">${t.items.map(icon).join('')}</span>
      <span><strong>${t.name}</strong>${t.boon}<em>${t.cost}</em>
      <small>♜ Рекорд · ${best(t.id,heroId)||'—'}</small></span>
    </button>`).join('')}
    <small>Рекорды отдельно для каждого испытания.<br>Достижения, новые рецепты и коды открываются только в обычном забеге.</small>
    <button class="secondary" data-action="trial-back">К ВЫБОРУ ГЕРОЯ</button>
  </section>`;
}
