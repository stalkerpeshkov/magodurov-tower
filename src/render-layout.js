import { gameScale } from './viewport.js';

export function renderDensity() {
  const scale = gameScale();
  // Минимальная двойная отрисовка сглаживает уменьшение больших PNG и на обычных экранах.
  return Math.min(4, Math.max(2, Math.ceil(scale * (window.devicePixelRatio || 1) * 4) / 4));
}

export function fitSprite(sprite, width, height = width) {
  const scale = Math.min(width / sprite.width, height / sprite.height);
  sprite.setScale(scale);
  return sprite;
}
