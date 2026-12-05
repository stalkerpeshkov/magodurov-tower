export const rewardEffects = reward => reward.effects ?? [{ stat: reward.stat, add: reward.value, maxHpRate: reward.healRate }];

export function rewardHealing(effect, maxHp) {
  if (effect.fullHeal) return maxHp;
  return Math.max(effect.add ?? 0, Math.round(maxHp * (effect.maxHpRate ?? 0)));
}
