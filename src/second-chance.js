export function secondChanceScreen(run, icon) {
  return `<section class="overlay-page second-chance" aria-label="Второй шанс">
    <span class="eyebrow">СМЕРТЬ ЕЩЁ МОЖНО УГОВОРИТЬ</span>
    <h1>Обмануть смерть?</h1>
    <div class="revive-portrait">${icon(run.heroId)}</div>
    <p class="revive-floor">ЭТАЖ ${run.floor} · ${run.enemyName}</p>
    <div class="revive-promise"><strong>♥ ${run.hero.maxHp} / ${run.hero.maxHp} HP</strong><p>Полное здоровье.<br>Все предметы и улучшения сохраняются.</p></div>
    <p class="revive-rules">Тот же противник тоже восстановит HP.<br>Бой на этом этаже начнётся заново.</p>
    <span class="revive-limit">ОДИН ВТОРОЙ ШАНС НА ЗАБЕГ</span>
    <button class="gold" data-action="revive">ПРОДОЛЖИТЬ ПУТЬ</button>
    <button class="secondary" data-action="accept-death">ПРИЗНАТЬ ПОРАЖЕНИЕ</button>
    <p class="footnote">«В списке тебя не было. Иди, пока не проверили».</p>
  </section>`;
}
