import { artUrl } from './art.js';

const INTRO_KEY = 'magodurov:intro-seen:v1';
let seenThisSession = false;
// Start the small transition background during the menu, before the first victory.
const staircase = new Image();
staircase.src = artUrl('tower-stairs');

export function hasSeenIntro() {
  if (seenThisSession) return true;
  try { return localStorage.getItem(INTRO_KEY) === '1'; } catch { return false; }
}

export function rememberIntro() {
  seenThisSession = true;
  try { localStorage.setItem(INTRO_KEY, '1'); } catch { /* Private mode: remember for this session. */ }
}

export function introduction() {
  return `<section class="intro-screen" aria-labelledby="intro-heading"><div class="intro-scroll"><h1 id="intro-heading">БАШНЯ ЖДЁТ</h1><div class="intro-copy"><p>На вершине этой башни обещают исполнить любое желание.</p><p>Проблема в том, что никто не вернулся, чтобы это подтвердить.</p><p>Ты всё равно решил подняться.</p><p>Выбери героя, собирай сомнительные артефакты и узнай, что закончится раньше: этажи или твоя удача.</p></div><button class="gold intro-continue" data-action="intro-continue">НУ, Я ПОШЁЛ</button></div></section>`;
}

export function floorTransition(run) {
  return `<section class="ascent-screen" role="status" aria-live="polite" aria-label="Поднимаемся на этаж ${run.floor}"><div class="ascent-previous">ЭТАЖ ${run.cleared} ПРОЙДЕН</div><h1>ВЫШЕ — ХУЖЕ</h1><div class="ascent-traveller" aria-hidden="true"><img src="${artUrl(run.heroId)}" alt="" draggable="false"/></div><div class="ascent-destination"><strong>ЭТАЖ ${run.floor}</strong><span>${run.location.name}</span></div><p class="ascent-caption">Поднимаемся…</p></section>`;
}
