export const blast = {
  name:'Гремучая смесь', power:.6, cooldown:2,
  description:'Поджог уже отравленной цели вызывает взрыв на 60% атаки. Не чаще раза в 2 с.'
};
export const slow = {
  name:'Густая кровь', duration:3, normal:.8, boss:.9,
  description:'Кровотечение по отравленной цели снижает скорость её атак на 20% на 3 с. У боссов −10%. Повтор обновляет время.'
};

export const roast = {
  name:'Горячие объятия', bonus:.10,
  description:'Колючий свитер отражает ещё 10% полученного прямого урона, пока противник горит.'
};
export const venom = {
  name:'Токсичный ответ', power:1, doses:3,
  description:'При 3 и более дозах яда Нервный тик отвечает на 100% атаки вместо 75%. Шанс остаётся 20%.'
};
export const dressing = {
  name:'Первая колючая помощь', bonus:.08, threshold:.35,
  description:'Если после удара осталось меньше 35% HP, свитер отражает ещё 8% полученного прямого урона.'
};

export function synergies(items){
  const has=id=>items.includes(id);
  const result=[];
  const fire=has('kid-matches') || (has('rust-grater') && has('hot-sauce'));
  if(has('bad-yogurt')){
    if(fire)result.push(blast);
    if(has('rust-grater'))result.push(slow);
    if(has('nervous-tic'))result.push(venom);
  }
  if(has('spike-sweater')){
    if(fire)result.push(roast);
    if(has('odd-bandage'))result.push(dressing);
  }
  return result;
}

export function synergyHint(id,items){
  const current=synergies(items);
  const added=synergies([...items,id]).filter(rule=>!current.includes(rule));
  const labels=added.map(rule=>rule===blast?'Взрыв':rule===slow?'Замедление':rule.name);
  if(labels.join(' + ').length>28)return '✦ Новых синергий: '+labels.length;
  return labels.length?'✦ '+labels.join(' + '):'';
}

export function synergyPanel(items){
  const rules=synergies(items);
  if(!rules.length)return '';
  return '<h3 class="inventory-section-title">СИНЕРГИИ</h3>'+rules.map(rule=>
    `<p class="synergy-info ${rule===blast?"explosive":rule===slow?"slowing":"reactive"}"><b>✦ ${rule.name}</b>${rule.description}</p>`).join('');
}

// Scale only the remaining attack time. Boss buffs and revivals own the base speed.
export function slowEnemy(run){
  const s=run.status;
  if(s.slowUntil===Infinity){
    s.rate=run.isBoss?slow.boss:slow.normal;
    run.nextEnemy=run.time+Math.max(0,run.nextEnemy-run.time)/s.rate;
  }
  s.slowUntil=run.time+slow.duration;
}

export function expireSlow(run){
  const s=run.status;
  run.nextEnemy=run.time+Math.max(0,run.nextEnemy-run.time)*s.rate;
  s.slowUntil=Infinity;
  s.rate=1;
}
