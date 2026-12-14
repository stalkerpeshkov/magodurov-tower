import {editions,patches} from './boss-modifiers.js';

export function modifierAlert(root,event) {
  const patch=event.type==='patch';
  const message=document.createElement('div');
  message.className='modifier-alert '+(patch?'digital':'golden');
  message.textContent=patch?'ПАТЧ: '+patches[event.id][1]:editions[event.id][0];
  message.addEventListener('animationend',()=>message.remove(),{once:true});
  root.querySelector('.modifier-stack').append(message);
}

export function bossStatus(run) {
  if (!run.isBoss) return '';
  const m=run.modifiers;
  if (m?.pool) return m.buffs.filter(id=>id!=='heal').map(id=>editions[id][1]).join('    ') || 'ОНО ПРОСТО РАБОТАЕТ · 75% / 50% / 25%';
  if (m?.next) {
    const label=m.active?patches[m.active][0]+'  '+patches[m.active][1]:'ДО ПЕРВОГО ПАТЧА';
    return label+' · '+Math.ceil(m.next-run.time)+' с';
  }
  if (['ruthless_rebalance','it_just_works'].includes(run.boss.skill)) return '';
  if (run.boss.skill === 'wanted_level') return 'РОЗЫСК · +' + run.wantedLevel * 10 + '% УРОНА';
  if (run.boss.skill === 'console_optimization') return '30 FPS · После каждой третьей атаки +0,6 с ожидания';
  if (run.boss.skill === 'double-blessing') return run.enemy.attacks % 2 === 0 ? 'ДВОЙНОЕ БЛАГОСЛОВЕНИЕ · Следующая атака обычная' : 'ДВОЙНОЕ БЛАГОСЛОВЕНИЕ · Следующая атака двойная';
  if (run.boss.skill === 'no-life-steal') return 'КРОВЬ НЕ ДОНАТ · Вампиризм отключён';
  if (run.boss.skill === 'heavy-strike') return `Атак до усиленного удара: ${3 - run.enemy.attacks % 3}`;
  if (run.boss.skill === 'spore-shield') return run.enemy.shield > 0 ? `Щит босса: ${run.enemy.shield}` : `Атак до нового щита: ${3 - run.enemy.attacks % 3}`;
  if (run.boss.skill === 'fifth-dodge') {
    const remaining = 5 - run.enemy.incomingAttacks % 5;
    return remaining === 1 ? 'Следующий удар героя будет пропущен' : `Уворот через ${remaining} ${remaining === 5 ? 'ударов' : 'удара'} героя`;
  }
  return run.enemy.enraged ? 'ЯРОСТЬ: атака +20% · скорость +25%' : 'При половине HP босс впадёт в ярость';
}

export function bossIntroduction(run, icon) {
  return `<section class="overlay-page boss-intro" aria-label="Встреча с боссом">
    <span class="eyebrow">ОПАСНОСТЬ · ЭТАЖ ${run.floor}</span>
    <h1>Босс преграждает путь</h1>
    <div class="boss-portrait">${icon(run.enemyId)}</div>
    <h2>${run.enemyName}</h2>
    ${run.boss.tribute ? `<p class="boss-tribute">${run.boss.tribute}</p>` : ''}
    <p class="boss-quote">«${run.boss.line ?? run.boss.quote}»</p>
    <div class="boss-brief"><b>${run.boss.skillName ?? 'ОСОБЫЙ ПРИЁМ'}</b><p>${run.boss.mechanic}</p><span>♥ ${run.enemy.maxHp} &nbsp; ⚔ ${run.enemy.attack} &nbsp; ⬟ ${run.enemy.defense}</span></div>
    <p class="boss-prize">✦ Победи — получишь легендарную карточку на выбор</p>
    <button class="gold" data-action="boss-fight">⚔ &nbsp; К БОЮ!</button>
    <p class="footnote">Бой начнётся, когда будешь готов</p>
  </section>`;
}
