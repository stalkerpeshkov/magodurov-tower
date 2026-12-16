import { createTelemetry, productionTelemetryAllowed } from './index.js';
import './privacy.css';
import { CONSENT_KEY } from './queue.js';

export function browserTelemetry(version) {
  let storage;
  try { storage = window.localStorage; } catch { /* Storage is optional. */ }
  const endpoint = import.meta.env.VITE_ELEMENT_TEST_BUILD === '1' ? '' : (import.meta.env.VITE_TELEMETRY_URL?.trim() ?? '');
  const telemetry = createTelemetry({version, endpoint, storage, enabled:productionTelemetryAllowed({
    production:import.meta.env.PROD, endpoint, location:window.location,
  })});
  window.addEventListener('online', () => telemetry.flush());
  window.addEventListener('storage', event => {
    if (event.key !== CONSENT_KEY) return;
    try { telemetry.setPreference(JSON.parse(event.newValue) === 'enabled' ? 'enabled' : 'disabled'); } catch { telemetry.setPreference('disabled'); }
  });
  // Save only: closing/backgrounding Telegram is not proof that a run was finished.
  return telemetry;
}

export function statisticsSettings(telemetry) {
  return `<div class="privacy-overlay" role="dialog" aria-modal="true" aria-labelledby="privacy-title"><section class="privacy-panel"><h2 id="privacy-title">Игровая статистика</h2><p>Помоги настроить баланс башни: можно отправлять анонимные данные о герое, предметах, боях и результате забега в Google Sheets через сервис Google.</p><p>Telegram ID, имя, сообщения и другие данные профиля не собираются. Каждый забег получает отдельный случайный номер; общего номера игрока нет.</p><p>Данные могут храниться на устройстве до 7 дней для повторной отправки. Отключение удаляет местную очередь. Уже отправленные записи остаются в таблице.</p><p>${telemetry.configured ? `Сейчас: ${telemetry.preference === 'enabled' ? 'включено' : 'выключено'}. Включение действует со следующего забега.` : 'Сбор пока не подключён. Игра ничего не отправляет.'}</p><button class="secondary" data-action="telemetry-on">Включить со следующего забега</button><button class="secondary" data-action="telemetry-off">Отключить статистику</button><button class="secondary" data-action="privacy-close">Закрыть</button></section></div>`;
}

export function statisticsNotice(telemetry) {
  return telemetry.configured && telemetry.preference === 'pending' ? `<aside class="privacy-notice" aria-label="Сбор игровой статистики"><p>Помочь балансу башни? С твоего согласия отправим анонимную статистику забегов в Google Sheets.</p><button data-action="telemetry-on">Помочь</button><button data-action="telemetry-off">Нет, спасибо</button><button data-action="privacy">Подробнее</button></aside>` : '';
}
