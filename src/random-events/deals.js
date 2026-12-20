import { REWARDS, REWARD_BY_ID } from '../data.js';
import { sets } from '../sets.js';
import { DEAL_IDS } from './config.js';

const gear = ['axe','armor','boots','argument-fork','hustle-socks'];
const sample = (pool, rng, count = 3) => {
  const picks = [];
  while (pool.length && picks.length < count)
    picks.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return picks;
};

export function offerDeal(run, rng, previous) {
  const available = gear.filter(id => run.items.includes(id) &&
    (run.items.indexOf(id) !== run.items.lastIndexOf(id) ||
     !sets.some(s => run.activeSets.has(s.id) && s.items.includes(id))));
  const removable = REWARDS.filter(i => (i.tier ?? 'common') === 'common' &&
    !i.unique && !run.banned.has(i.id) && i.id !== run.pendingFreeze?.id);
  const options = {
    forge: available.length,
    market: available.length && run.eventItemPool('rare').length,
    altar: run.banned.size < 3 && removable.length,
    loan: !run.effects.has('magic_debt') && run.eventItemPool('legendary').length
  };
  const pool = DEAL_IDS.filter(id => options[id]);
  if (!pool.length) return null;
  const [id] = sample(pool.length > 1 ? pool.filter(x => x !== previous) : pool, rng, 1);
  if (id === 'altar') return {id, choices:sample(removable,rng).map(i => i.id)};
  if (id === 'forge') return {id, choices:sample(available,rng,1)};
  const reward = run.drawEventOffers(id === 'market' ? 'rare' : 'legendary',rng)[0];
  return {id, reward:reward.id, choices:id === 'loan' ? [reward.id] : sample(available,rng)};
}

export function settleDeal(run, event, item, rng) {
  if (event.id === 'altar') {
    run.banned.add(item.id);
    return '«'+item.name+'» больше не выпадет в этом забеге.';
  }
  if (event.id === 'forge') {
    if (rng() < .75) {
      run.applyReward(item);
      return 'Получилось! Ещё одна копия «'+item.name+'».';
    }
    run.removeGear(item);
    return 'Молоток цел. Одна копия «'+item.name+'» сломана.';
  }
  if (event.id === 'market') run.removeGear(item);
  else run.loanDebt = 3;
  const reward = REWARD_BY_ID[event.reward];
  run.applyReward(reward);
  return 'Получено: '+reward.name+'. '+(event.id === 'loan' ?
    'Три ближайшие награды за этажи без босса уйдут в счёт долга.' : 'Отдано: '+item.name+'.');
}
