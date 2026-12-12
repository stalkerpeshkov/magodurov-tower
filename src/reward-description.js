import { rewardStatValue } from './game.js';
import { rewardEffects, rewardHealing } from './healing.js';

export function rewardDescription(reward, hero, ownedItems) {
  if (reward.consumable) return reward.effect;
  if (reward.id === 'offensive-shield') return `+50% текущей защиты к урону каждого удара (сейчас +${Number((hero.defense * 0.5).toFixed(2)).toLocaleString('ru')})`;
  const effects = rewardEffects(reward);
  if (reward.id === 'paladin-shield' || reward.id === 'pretenders-relic') {
    const stat = effects[0].stat; let next = hero[stat]; const first = !ownedItems.includes(reward.id);
    for (const effect of effects) next = rewardStatValue(effect, next, first);
    const number = n => Number(n.toFixed(2)).toLocaleString('ru');
    return reward.id === 'paladin-shield' ? `Защита: ${number(hero.defense)} → ${number(next)} (${first ? '+15%, затем +4' : 'повтор: +3'})` : `Наносимый урон: ×${number(hero.damageMultiplier)} → ×${number(next)} (${first ? '+20%' : 'повтор: +5%'})`;
  }
  const healing = effects.find(effect => effect.stat === 'hp' && effect.maxHpRate);
  if (healing) {
    let maxHp = hero.maxHp;
    for (const effect of effects) {
      if (effect.stat === 'hp') break;
      if (effect.stat === 'maxHp') maxHp = rewardStatValue(effect, maxHp, !ownedItems.includes(reward.id));
    }
    return `${reward.id === 'second-heart' ? '+60 к максимуму HP; ' : ''}лечение ${rewardHealing(healing, maxHp)} HP (${Math.round(healing.maxHpRate * 100)}% ${reward.id === 'second-heart' ? 'нового ' : ''}максимума${healing.add ? `, мин. ${healing.add}` : ''})${reward.id === 'potion' ? '; +1 к защите' : ''}`;
  }
  if (reward.id !== 'counts-gift') return reward.effect;
  const current = hero.lifeStealRate;
  if (hero.overhealToMaxHp) return 'Вампиризм '+Math.round(current*100)+'% → '+Math.round(current*100+3)+'% (макс. 15%)';
  const next = rewardStatValue(reward.effects[0], current, !ownedItems.includes(reward.id));
  const percent = value => Number((value * 100).toFixed(2)).toLocaleString('ru');
  return `Вампиризм: ${percent(current)}% → ${percent(next)}% (макс. ${percent(reward.effects[0].max)}%)`;
}
