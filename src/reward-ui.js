export function rewardHealth(run) {
  const { hp, maxHp } = run.hero;
  const percent = Math.max(0, Math.min(100, hp / maxHp * 100));
  const level = percent <= 25 ? 'low' : percent <= 50 ? 'medium' : 'healthy';
  const note = run.isBoss && !run.skippedFloor
    ? `После босса: +${run.bossHealing} HP · до 25% максимума`
    : 'HP сохраняется между этажами';
  return `<section class="survivor reward-health health-${level}" aria-label="Здоровье героя перед выбором награды"><div class="reward-health-heading"><b>ТВОЁ ЗДОРОВЬЕ</b><strong>♥ ${hp} / ${maxHp} HP</strong></div><div class="reward-health-track" role="progressbar" aria-label="Здоровье героя" aria-valuemin="0" aria-valuemax="${maxHp}" aria-valuenow="${hp}" aria-valuetext="${hp} из ${maxHp} HP"><div style="width:${percent}%"></div></div><p>${note}</p></section>`;
}
