import test from 'node:test';
import assert from 'node:assert/strict';
import { spriteAnchor } from '../src/render-layout.js';

function sprite(scale, flipX = false) {
  return { width: 1254, height: 1254, flipX, displayOriginX: 627, displayOriginY: 1254,
    getWorldTransformMatrix: () => ({transformPoint: (x, y) => ({x: 100 + x * scale, y: 397 + y * scale})}) };
}
test('archer projectile tip follows bow art and sprite size', () => {
  const a = spriteAnchor(sprite(211 / 1254), 0.934, 0.366);
  assert.ok(Math.abs(a.x - 191.574) < 0.01);
  assert.ok(Math.abs(a.y - 263.226) < 0.01);
  assert.ok(spriteAnchor(sprite(0.3), 0.934, 0.366).y < a.y);
  assert.ok(Math.abs(spriteAnchor(sprite(211 / 1254, true), 0.934, 0.366).x - 8.426) < 0.01);
});
