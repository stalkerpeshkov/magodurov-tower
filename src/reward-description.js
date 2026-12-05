import { rewardStatValue } from './game.js';
import { rewardEffects, rewardHealing } from './healing.js';

export function rewardDescription(reward, hero, ownedItems) {
  if (reward.id === 'offensive-shield') return `+50% текущей защиты к урону каждого удара (сейчас +${Number((hero.defense * 0.5).toFixed(2)).toLocaleString('ru')})`;
  const effects = rewardEffects(reward);
  const healing = effects.find(effect => effect.stat === 'hp' && effect.maxHpRate);
  if (healing) {
    let maxHp = hero.maxHp;
    for (const effect of effects) {
      if (effect.stat === 'hp') break;
      if (effect.stat === 'maxHp') maxHp = rewardStatValue(effect, maxHp, !ownedItems.includes(reward.id));
    }
    return `${reward.id === 'second-heart' ? '+60 к максимуму HP; ' : ''}лечение ${rewardHealing(healing, maxHp)} HP (${Math.round(healing.maxHpRate * 100)}% ${reward.id === 'second-heart' ? 'нового ' : ''}максимума, мин. ${healing.add})${reward.id === 'potion' ? '; +1 к защите' : ''}`;
  }
  if (reward.id !== 'counts-gift') return reward.effect;
  const current = hero.lifeStealRate;
  const next = rewardStatValue(reward.effects[0], current, !ownedItems.includes(reward.id));
  const percent = value => Number((value * 100).toFixed(2)).toLocaleString('ru');
  return `Вампиризм: ${percent(current)}% → ${percent(next)}% (макс. ${percent(reward.effects[0].max)}%)`;
}
