import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  // El ensayo necesita EventSource de Node y tarda unos segundos: se lanza con `npm run ensayo`.
  test: { exclude: [...configDefaults.exclude, 'test/ensayo/**'] },
});
