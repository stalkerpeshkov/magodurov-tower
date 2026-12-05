import { defineConfig } from 'vite';

export default defineConfig({
  // Относительная сборка работает и в /, и в /<repository>/.
  // Vite переписывает CSS-пути /art/... в ../art/... внутри dist/assets/.
  base: './',
  build: { rollupOptions: { output: { manualChunks: { phaser: ['phaser'] } } } },
});
