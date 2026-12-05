// Обводка по альфа-силуэту в логических пикселях. Работает и без WebGL-шейдеров.
// Слои повторяют поворот, масштаб, отражение и прозрачность исходного бойца.
export class ActorContrast {
  constructor(scene, sprite, edgeColor) {
    this.sprite = sprite;
    this.layers = [];
    const add = (x, y, color, opacity) => {
      const image = scene.add.image(sprite.x, sprite.y, sprite.texture.key)
        .setTintFill(color).setOrigin(sprite.originX, sprite.originY);
      scene.children.moveBelow(image, sprite);
      this.layers.push({ image, x, y, opacity });
    };
    // Рассеянная тень со смещением вниз и вправо.
    for (const [x, y, opacity] of [[3, 5, 0.24], [1, 5, 0.12], [5, 5, 0.12], [3, 3, 0.12], [3, 7, 0.12]]) {
      add(x, y, 0x10091b, opacity);
    }
    const ring = (radius, color, opacity) => {
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        add(Math.cos(angle) * radius, Math.sin(angle) * radius, color, opacity);
      }
    };
    ring(2.2, edgeColor, 0.25);
    ring(1.4, 0x160b24, 0.88);
    this.sync();
  }
  sync() {
    const sprite = this.sprite;
    for (const layer of this.layers) {
      const image = layer.image;
      if (image.texture !== sprite.texture || image.frame !== sprite.frame) image.setTexture(sprite.texture.key, sprite.frame.name);
      image.setPosition(sprite.x + layer.x, sprite.y + layer.y)
        .setScale(sprite.scaleX, sprite.scaleY)
        .setRotation(sprite.rotation)
        .setFlip(sprite.flipX, sprite.flipY)
        .setVisible(sprite.visible)
        .setAlpha(sprite.alpha * layer.opacity);
    }
  }
}
