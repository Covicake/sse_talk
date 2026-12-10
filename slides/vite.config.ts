import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Un único index.html con todo dentro: se abre con doble clic (file://), sin servidor.
export default defineConfig({
  plugins: [viteSingleFile()],
  base: './',
  build: { target: 'es2022', cssCodeSplit: false },
  test: { environment: 'jsdom', include: ['test/**/*.test.ts'] },
});
