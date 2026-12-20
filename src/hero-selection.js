export function heroAtOffset(heroIds, current, offset) {
  if (!heroIds.length) return null;
  const index = Math.max(0, heroIds.indexOf(current));
  return heroIds[((index + offset) % heroIds.length + heroIds.length) % heroIds.length];
}

export function heroSelection({ heroes, selected, back, icon, itemIcon, trialsEnabled=false }) {
  const ids = Object.keys(heroes);
  const hero = heroes[selected] ?? heroes[ids[0]];
  const index = ids.indexOf(hero.id);
  const navigation = ids.length > 1;
  return `${back}
    <div class="small-title">БОЕВАЯ БАШНЯ <span>МАГОДУРОВ</span></div>
    <header class="screen-heading"><h1>Выбери героя</h1><p>Листай героев и найди своего безумца</p></header>
    <section class="hero-carousel" role="region" aria-roledescription="карусель" aria-label="Выбор героя" tabindex="0">
      ${navigation ? '<button class="square carousel-arrow carousel-prev" data-action="hero-prev" aria-label="Предыдущий герой">‹</button>' : ''}
      <article class="hero-card selected carousel-card" data-hero="${hero.id}" role="group" aria-roledescription="слайд" aria-label="${index + 1} из ${ids.length}: ${hero.name}">
        <span class="hero-role">${hero.damageLabel ?? 'БОЕЦ БАШНИ'}</span>
        <h2>${hero.name}</h2>
        ${icon(hero.id)}
        <p class="hero-quote">${hero.role}</p>
        ${hero.passiveName ? `<button class="hero-passive" data-action="hero-info" aria-label="${hero.passiveName}: описание ${hero.name}"><img src="./art/passive-${hero.id}.png" alt=""> ${hero.passiveName} <span aria-hidden="true">ⓘ</span></button>` : ''}
        <div class="stats">
          <span>♥ Здоровье <b>${hero.stats.maxHp}</b></span>
          <span>⚔ Атака <b>${hero.stats.attack}</b></span>
          <span>⬟ Защита <b>${hero.stats.defense}</b></span>
          <span>ϟ Атак/сек <b>${hero.stats.speed.toLocaleString('ru')}</b></span>
        </div>
        <span class="gear-label">СТАРТОВАЯ ЭКИПИРОВКА</span>
        <div class="gear">${hero.equipment.map((name, i) => `<span>${hero.equipmentIcons?.[i] ? itemIcon(hero.equipmentIcons[i]) : ''}<small>${name}</small></span>`).join('')}</div>
      </article>
      ${navigation ? '<button class="square carousel-arrow carousel-next" data-action="hero-next" aria-label="Следующий герой">›</button>' : ''}
      <div class="carousel-position" role="status" aria-live="polite" aria-atomic="true" aria-label="${hero.name}, герой ${index + 1} из ${ids.length}"><span class="carousel-dots" aria-hidden="true">${ids.map(id => `<i class="${id === hero.id ? 'active' : ''}"></i>`).join('')}</span></div>
    </section>
    <button class="gold start" data-action="start">▶ &nbsp; НАЧАТЬ ЗАБЕГ</button>
    ${trialsEnabled ? '<button class="trial-open" data-action="trials">✦ ИСПЫТАНИЯ ›</button>' : `<p class="footnote">${navigation ? 'Свайпни или нажми стрелку, чтобы сменить героя' : 'Бои идут сами. Твоя сила — в выборе наград.'}</p>`}`;
}

export function heroDetails(hero) {
  return `<div class="hero-details-overlay"><section class="hero-info-panel" role="dialog" aria-modal="true" aria-labelledby="hero-info-title"><span class="eyebrow">${hero.damageLabel}</span><h2 id="hero-info-title">${hero.name}</h2><img width="64" src="./art/passive-${hero.id}.png" alt=""><p>${hero.description ?? hero.role}</p><h3>${hero.passiveName}</h3><p>${hero.passiveDescription}</p><p class="hero-info-example">${hero.passiveJoke}</p><button class="secondary" data-action="close-hero-info">ПОНЯТНО</button></section></div>`;
}
