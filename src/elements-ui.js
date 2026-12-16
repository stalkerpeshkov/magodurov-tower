import { ELEMENTS, LINKS, elementFor } from './elements.js';

const glyphs = {
  lightning: '<path d="M9.5.5 2 9.3h5.4l-.9 6.2L14 6.6H8.6l.9-6.1Z"/>',
  stone: '<path d="M8 1 15 6.2 12.4 14.6H3.6L1 6.2 8 1Z"/>',
  life: '<path d="M8 15 1.6 8.2C-1.4 4.2 3.4-1.5 8 3.6 12.6-1.5 17.4 4.2 14.4 8.2Z"/>',
};
const glyph = key => `<svg class="element-icon element-${key}" aria-hidden="true" viewBox="0 0 16 16">${glyphs[key]}</svg>`;
const badge = (key, suffix = '') => `<span class="element-tag element-${key}">${glyph(key)}${ELEMENTS[key]}${suffix}</span>`;
export const itemTag = id => elementFor(id) ? badge(elementFor(id)) : '';

const snowflake = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
  ${[0, 60, 120].map(angle => `<path transform="rotate(${angle} 12 12)" d="M12 1v22M9 3l3 3 3-3M9 21l3-3 3 3"/>`).join('')}
</svg>`;

// Keep the two targets siblings: tapping a flake must never pick a reward.
export function rewardOffer(run, item, index, body) {
  const reward = `<button type="button" class="reward-card reward-${item.rarity ?? item.tier ?? 'common'}" data-reward="${item.id}" data-reward-version="${run.rewardVersion}">${body}</button>`;
  const locked = run.frozenId === item.id && run.state === 'reward';
  if (!locked && !run.canFreeze(index)) return reward;
  const label = locked ? `Карта сохранена: ${item.name}` : `Заморозить до следующего выбора: ${item.name}. Один раз за забег`;
  return `<div class="reward-offer${locked ? ' has-frost' : ''}">${reward}
    <button type="button" class="freeze-card" data-action="freeze" data-index="${index}" data-reward-version="${run.rewardVersion}"
      aria-label="${label}" title="${label}" aria-pressed="${locked}" ${locked ? 'disabled' : ''}>${snowflake}</button>
  </div>`;
}

export function elementPanel(run) {
  const counts = run.elementCounts;
  const counters = Object.keys(ELEMENTS).map(key => badge(key, ` · ${counts[key]}`)).join('');
  const rows = LINKS.map(({ id, name, description, elements: [a, b] }) => {
    const available = run.hasLink(id);
    const current = run.battleLink === id;
    const selected = run.activeLink === id;
    const progress = a === b ? Math.min(2, counts[a]) : Number(counts[a] > 0) + Number(counts[b] > 0);
    const status = !available ? `${progress}/2` : selected ? (current ? 'Активна' : 'След. бой') : 'Выбрать';
    const combo = `${ELEMENTS[a]} + ${ELEMENTS[b]}`;
    return `<button type="button" class="element-link" data-action="select-link" data-link="${id}"
      aria-pressed="${selected}" ${available ? '' : 'disabled'}
      aria-label="${name}. ${combo}. ${description} ${current ? 'Действует в этом бою. ' : ''}${status}">
      <span class="link-heading">${glyph(a)}${glyph(b)}<b>${name}</b><span>${status}</span></span>
      <span class="link-description">${current && !selected ? '<b>В этом бою. </b>' : ''}${description}</span>
    </button>`;
  }).join('');
  return `<section class="element-panel" aria-label="Стихии и связки">
    <h3 class="inventory-section-title">СТИХИИ И СВЯЗКИ</h3>
    <div class="element-counts">${counters}</div>
    <p>Копии не в счёт. Выбери одну связку на следующий бой.</p>
    <div class="link-list">${rows}</div>
  </section>`;
}
