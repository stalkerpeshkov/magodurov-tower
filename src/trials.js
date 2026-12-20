import { HEROES, REWARD_BY_ID } from './data.js';

export const trials = [
  {id:'blood',name:'Донор поневоле',items:['rust-grater','surgeon'],
   startStat:0, boon:'Кровотечение каждое 4-е попадание', cost:'Эффективность лечения −25%', healing:.75},
  {id:'fire',name:'Техника небезопасности',items:['kid-matches','fuel-can'],
   startStat:0, boon:'20% на поджог, урон горения +50%',cost:'Получаемый прямой урон +15%',incoming:1.15},
  {id:'poison',name:'Срок вышел',items:['bad-yogurt','culture'],
   startStat:.5, boon:'До 8 доз яда · +0,5 защиты',cost:'Урон прямых атак −15%',outgoing:.85},
  {id:'thorns',name:'Колючий характер',items:['spike-sweater','wire'],
   startStat:2, boon:'Отражение 20% · +2 защиты',cost:'Скорость атаки −15%',speed:.85}
];

// Only the initial pair uses these values. Keep regular rewards and their descriptions intact.
export function trialItem(item,trial){
  if(!trial?.items.includes(item.id))return item;
  const effects=item.effects.map(effect=>({...effect,add:trial.startStat/trial.items.length}));
  const prefix=trial.startStat?'+'+effects[0].add.toLocaleString('ru')+' защиты. ':'';
  return {...item,effects,effect:prefix+item.abilityText};
}

export function applyTrial(run,id){
  const trial=trials.find(t=>t.id===id);
  if(!trial || run.mode!=='normal' || run.state!=='ready' || run.floor || run.cleared || run.items.length)return false;
  run.mode='trial';
  run.trial=trial;
  for(const item of trial.items)run.applyReward(trialItem(REWARD_BY_ID[item],trial));
  return true;
}

export function trialMenu(heroId,icon,best){
  return `<section class="archive trials" aria-label="Испытания">
    <h2>Испытания</h2><b>${HEROES[heroId].name}</b>
    <div>Стартовые предметы дают только указанные бонусы.<br>Штраф действует до конца забега.</div>
    ${trials.map(t=>`<button class="trial-card" data-action="trial-run" data-trial="${t.id}">
      <span class="trial-art">${t.items.map(icon).join('')}</span>
      <span><strong>${t.name}</strong>${t.boon}<em>${t.cost}</em>
      <small>♜ Рекорд · ${best(t.id,heroId)||'—'}</small></span>
    </button>`).join('')}
    <small>Рекорды отдельно для каждого испытания.<br>Достижения, новые рецепты и коды открываются только в обычном забеге.</small>
    <button class="secondary" data-action="trial-back">К ВЫБОРУ ГЕРОЯ</button>
  </section>`;
}
