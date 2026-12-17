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

// Normalized on the unflipped source image; Phaser stores the origin in texture pixels.
export function spriteAnchor(sprite, u, v) {
  return sprite.getWorldTransformMatrix().transformPoint(
    sprite.width * (sprite.flipX ? 1 - u : u) - sprite.displayOriginX,
    sprite.height * (sprite.flipY ? 1 - v : v) - sprite.displayOriginY
  );
}
