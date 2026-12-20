import './tower-menu.css';

const icons = {
  sound:'<path fill="currentColor" d="M1 9h4l6-5v16l-6-5H1z"/><path d="M15 8q4 4 0 8m3-11q8 7 0 14"/>',
  fullscreen:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  tools:'<circle cx="12" cy="12" r="7" stroke-width="4"/><path stroke-width="4" d="M12 3v1m0 16v1M3 12h1m16 0h1M5.6 5.6l.8.8m11.2 11.2.8.8m0-12.8-.8.8M6.4 17.6l-.8.8"/>',
  close:'<path d="M6 6l12 12M6 18L18 6"/>',
  privacy:'<path d="M3 21h18"/><path fill="currentColor" stroke="none" d="M3 11h4v7H3zM10 3h4v15h-4zM17 7h4v11h-4z"/>'
};
const svg=id=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${icons[id]}</svg>`;
const button=(action,icon,label)=>`<button class="square tower-icon" data-action="${action}" aria-label="${label}" title="${label}">${svg(icon)}</button>`;

export const soundButton=button('sound','sound','Настройки звука');
export const menuControls=button('fullscreen','fullscreen','Полный экран')+soundButton+button('tools','tools','Меню башни');

export function towerMenu(armed){
  const row=(name,art,action)=>`<button class="tower-row" ${action?'data-action="'+action+'"':'disabled'}>
    ${art?`<img src="./art/${art}.png" alt="">`:svg('privacy')}
    <span>${name}</span>${action?'<b aria-hidden="true">›</b>':'<small>Скоро</small>'}
  </button>`;
  return `<div class="tower-shade"><section class="tower-panel" role="dialog" aria-labelledby="tower-title">
    <header><h2 id="tower-title">Меню башни</h2>${button('tools-close','close','Закрыть меню')}</header>
    ${row('Секреты'+(armed?' ✓':''),'fate-scroll','secrets')}
    ${row('Игровая статистика',null,'privacy')}
    ${row('Бестиарий','mimic-discount')}
    ${row('Энциклопедия','safety-textbook')}
  </section></div>`;
}
