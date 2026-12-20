export const blast = {
  name:'Гремучая смесь', power:.6, cooldown:2,
  description:'Поджог уже отравленной цели вызывает взрыв на 60% атаки. Не чаще раза в 2 с.'
};
export const slow = {
  name:'Густая кровь', duration:3, normal:.8, boss:.9,
  description:'Кровотечение по отравленной цели снижает скорость её атак на 20% на 3 с. У боссов −10%. Повтор обновляет время.'
};

export function synergies(items){
  const has=id=>items.includes(id);
  if(!has('bad-yogurt'))return [];
  const result=[];
  if(has('kid-matches') || (has('rust-grater') && has('hot-sauce')))result.push(blast);
  if(has('rust-grater'))result.push(slow);
  return result;
}

export function synergyHint(id,items){
  const current=synergies(items);
  const added=synergies([...items,id]).filter(rule=>!current.includes(rule));
  return added.length?'✦ '+added.map(rule=>rule===blast?'Взрыв':'Замедление').join(' + '):'';
}

export function synergyPanel(items){
  const rules=synergies(items);
  if(!rules.length)return '';
  return '<h3 class="inventory-section-title">СИНЕРГИИ</h3>'+rules.map(rule=>
    `<p class="synergy-info ${rule===blast?"explosive":"slowing"}"><b>✦ ${rule.name}</b>${rule.description}</p>`).join('');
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
