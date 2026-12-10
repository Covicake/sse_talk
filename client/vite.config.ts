import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const servidor = 'http://localhost:8080';

export default defineConfig({
  base: '/demo/', // la raíz es el deck; la demo se sirve en /demo/
  plugins: [react()],
  server: {
    proxy: {
      '/events': servidor,
      '/reaccion': servidor,
      '/voto': servidor,
      '/generar': servidor,
      '/api': servidor,
    },
  },
  test: { environment: 'jsdom', include: ['test/**/*.test.{ts,tsx}'] },
});
