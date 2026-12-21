let activeApp = null;
let orientationLocked = false;

const call = (app, method, ...args) => {
  try { return app?.[method]?.(...args); } catch { return undefined; }
};
const supports = (app, version) => {
  try { return app?.isVersionAtLeast?.(version) ?? false; } catch { return false; }
};

export function setupTelegram() {
  const sync = () => {
    const root = document.documentElement;
    const visualHeight = window.visualViewport?.height ?? window.innerHeight;
    const hostHeight = activeApp?.viewportStableHeight || activeApp?.viewportHeight;
    root.style.setProperty('--host-height', `${hostHeight > 0 ? Math.min(hostHeight, visualHeight) : visualHeight}px`);
    for (const edge of ['top', 'bottom', 'left', 'right']) {
      root.style.setProperty(`--host-${edge}`, `${Math.max(0, Number(activeApp?.safeAreaInset?.[edge]) || 0)}px`);
      root.style.setProperty(`--host-content-${edge}`, `${Math.max(0, Number(activeApp?.contentSafeAreaInset?.[edge]) || 0)}px`);
    }
    // Telegram фиксирует ТЕКУЩУЮ ориентацию: не закрепляем горизонтальный запуск.
    if (activeApp && supports(activeApp, '8.0') && !orientationLocked && window.innerHeight >= window.innerWidth) {
      call(activeApp, 'lockOrientation'); orientationLocked = true;
    }
    window.dispatchEvent(new Event('game-viewport-change'));
  };
  const initialize = () => {
    const app = window.Telegram?.WebApp;
    const launched = /[?&#]tgWebApp/.test(location.search + location.hash);
    if (!app || (!launched && (!app.platform || app.platform === 'unknown'))) { sync(); return; }
    if (activeApp) return;
    activeApp = app;
    document.documentElement.dataset.telegram = 'true';
    call(app, 'setHeaderColor', '#140e26');
    call(app, 'setBackgroundColor', '#140e26');
    if (supports(app, '7.10')) call(app, 'setBottomBarColor', '#140e26');
    call(app, 'ready');
    if (['ios', 'android', 'android_x'].includes(app.platform)) call(app, 'expand');
    for (const event of ['viewportChanged', 'safeAreaChanged', 'contentSafeAreaChanged', 'fullscreenChanged', 'fullscreenFailed']) call(app, 'onEvent', event, sync);
    call(app, 'onEvent', 'deactivated', () => window.dispatchEvent(new Event('game-background')));
    call(app, 'onEvent', 'activated', () => {sync(); window.dispatchEvent(new Event('game-foreground'));});
    sync();
  };
  window.addEventListener('resize', sync);
  window.visualViewport?.addEventListener('resize', sync);
  document.addEventListener('fullscreenchange', sync);
  const sdk = document.getElementById('telegram-sdk');
  sdk?.addEventListener('load', initialize, { once: true });
  sdk?.addEventListener('error', sync, { once: true });
  initialize();
}

export function fullscreenState() {
  if (activeApp) {
    if (!supports(activeApp, '8.0') || !activeApp.requestFullscreen || !activeApp.exitFullscreen) return null;
    return !!activeApp.isFullscreen;
  }
  return document.fullscreenEnabled ? !!document.fullscreenElement : null;
}

// Only a deliberate click may change the window, including after returning from a battle.
export async function toggleFullscreen() {
  const full = fullscreenState();
  if (full === null) return;
  if (activeApp) {
    call(activeApp, full ? 'exitFullscreen' : 'requestFullscreen');
    return;
  }
  try {
    if (full) await document.exitFullscreen?.();
    else if (document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
      await window.screen.orientation?.lock?.('portrait').catch(() => {});
    }
  } catch { /* Неподдерживаемый полноэкранный режим не мешает игре. */ }
}

export function openBlog(notify) {
  const url = import.meta.env.VITE_BLOG_URL?.trim() || 'https://t.me/+4SA2wq1ey3MyMzJi';
  if (!url || !/^https:\/\/t\.me\/(?:\+[a-zA-Z0-9_-]+|[a-zA-Z0-9_/?=&-]+)$/.test(url)) {
    notify('Ссылка на блог пока не настроена.');
    return;
  }
  if (window.Telegram?.WebApp?.openTelegramLink) window.Telegram.WebApp.openTelegramLink(url);
  else window.open(url, '_blank', 'noopener,noreferrer');
}
