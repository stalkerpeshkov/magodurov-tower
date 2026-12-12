import { REWARD_BY_ID } from './data.js';

const flask = REWARD_BY_ID['sturdy-flask'];
export function flaskState(run, blocked = false) {
  const count = run.consumables[flask.id] ?? 0;
  const capacity = flask.consumable.capacity;
  const disabled = blocked || run.state !== 'battle' || (run.combatHero??run.hero).hp <= 0 || (run.combatHero??run.hero).hp >= (run.combatHero??run.hero).maxHp || count <= 0;
  const reason = count <= 0 ? 'Запас пуст.' : (run.combatHero??run.hero).hp >= (run.combatHero??run.hero).maxHp ? 'Здоровье полное.' : '';
  const healPercent = Math.round(flask.consumable.healRate * 100 * (run.healingMultiplier ?? 1));
  const label = `Добротная фласка: ${count} из ${capacity}. Восстанавливает ${healPercent}% максимального HP. ${healPercent < 75 ? 'Лечение временно ослаблено. ' : ''}${reason}`.trim();
  return {count, capacity, disabled, label, healPercent};
}

export function flaskButton(run, icon, blocked) {
  const state = flaskState(run, blocked);
  return `<button class="flask-button" data-action="use-flask" aria-label="${state.label}" title="${state.label}" ${state.disabled ? 'disabled' : ''}>${icon(flask.id)}<span class="flask-button-copy"><b data-flask-count>${state.count}/${state.capacity}</b><small data-flask-heal>+${state.healPercent}% HP</small></span></button>`;
}

export function updateFlaskButton(button, run, blocked) {
  if (!button) return;
  const state = flaskState(run, blocked);
  if (button.disabled !== state.disabled) button.disabled = state.disabled;
  if (button.getAttribute('aria-label') !== state.label) {
    button.setAttribute('aria-label', state.label);
    button.title = state.label;
  }
  const healLabel = button.querySelector('[data-flask-heal]');
  if (healLabel) healLabel.textContent = `+${state.healPercent}% HP`;
  const count = button.querySelector('[data-flask-count]');
  const text = `${state.count}/${state.capacity}`;
  if (count.textContent !== text) count.textContent = text;
}

export function consumablesInventory(run, icon) {
  const count = run.consumables[flask.id] ?? 0;
  const used = run.consumablesUsed[flask.id] ?? 0;
  const healed = run.consumableHealing[flask.id] ?? 0;
  return `<h3 class="inventory-section-title">РАСХОДНИКИ</h3><article class="inventory-entry inventory-rare" data-consumable="${flask.id}"><span class="inventory-entry-icon">${icon(flask.id)}</span><div class="inventory-entry-copy"><h3>${flask.name}</h3><span class="inventory-entry-count">В ЗАПАСЕ: ${count} / ${flask.consumable.capacity}</span><ul><li>По нажатию в бою восстанавливает 75% максимального HP, не выше максимума.</li><li>Использовано: ${used}. Восстановлено: ${healed} HP.</li></ul><p class="inventory-help">Кнопка фласки находится справа от «Бой идёт…». На паузе и в инвентаре расходники не используются.</p></div></article>`;
}
