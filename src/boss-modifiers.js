export const editions = {
  damage:['Юбилейное издание','⚔ +15%'],
  speed:['Улучшенная производительность','ϟ +15%'],
  defense:['Обновлённые текстуры','⬟ +20%'],
  heal:['Переиздание','♥ +10%'],
};
export const patches = {
  speed:['ϟ','СКОРОСТЬ −25%'],
  damage:['⚔','УРОН −25%'],
  healing:['♥','ЛЕЧЕНИЕ −50%'],
};

export function beginModifiers(run) {
  const skill=run.boss?.skill;
  if (skill==='it_just_works') return {start:run.combatHero, pool:Object.keys(editions), buffs:[], healed:0};
  if (skill==='ruthless_rebalance') return {start:run.combatHero, count:0, next:5, active:null, ms:{speed:0,damage:0,healing:0}};
  return null;
}

export function checkEditions(run,events) {
  const m=run.modifiers, e=run.enemy;
  if (!m?.pool || e.hp<=0) return;
  // Freeze crossed thresholds before any instant healing.
  const fraction=e.hp/e.maxHp;
  while (m.buffs.length<3 && fraction<=[.75,.5,.25][m.buffs.length]) {
    const [id]=m.pool.splice(Math.floor(run.rng()*m.pool.length),1);
    m.buffs.push(id);
    events.push({type:'edition',id});
    if (id==='damage') e.damageMultiplier*=1.15;
    if (id==='defense') e.defense*=1.2;
    if (id==='speed') {
      e.speed*=1.15;
      run.nextEnemy=run.time+Math.max(0,run.nextEnemy-run.time)/1.15;
    }
    if (id==='heal') {
      m.healed=Math.min(e.maxHp-e.hp,Math.round(e.maxHp*.1));
      e.hp+=m.healed;
      events.push({type:'enemy-heal',amount:m.healed});
    }
  }
}

export function installPatch(run,events) {
  const m=run.modifiers;
  const speed=run.combatHero.speed;
  if (m.active) m.ms[m.active]+=5000;
  m.active=Object.keys(patches)[m.count++%3];
  m.next+=5;
  // Preserve the completed fraction of the attack on both entry and expiry.
  run.nextHero=run.time+Math.max(0,run.nextHero-run.time)*speed/run.combatHero.speed;
  events.push({type:'patch',id:m.active});
}

export function finishModifiers(run,result) {
  const m=run.modifiers;
  if (!m) return;
  const duration_ms=Math.round(run.time*1000);
  if (m.active) m.ms[m.active]+=duration_ms-m.count*5000;
  run.modifiers=null;
  if (m.pool) {
    for (const field of ['speed','damageMultiplier','defense']) run.enemy[field]=run.enemyStart[field];
  }
  run.emit('modifier_result',{result,start:m.start,duration_ms,hero_hp:run.hero.hp,boss_hp:run.enemy.hp,
    ...(m.pool ? {thresholds:m.buffs.length,buffs:m.buffs,healed:m.healed}
      : {patches:m.count,active:m.active,patch_ms:m.ms})});
}
