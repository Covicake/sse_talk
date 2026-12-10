import { describe, expect, it } from 'vitest';
import { aplicarTema } from '../src/tema.ts';

const raiz = () => document.createElement('html');

describe('aplicarTema', () => {
  it('?tema=oscuro fuerza el tema oscuro, para la demo incrustada en el deck', () => {
    const el = raiz();
    aplicarTema('?tema=oscuro', el);
    expect(el.dataset['tema']).toBe('oscuro');
  });
  it('sin parámetro, o con un valor desconocido, deja que mande el sistema', () => {
    for (const q of ['', '?x=1', '?tema=rosa', '?tema=']) {
      const el = raiz();
      aplicarTema(q, el);
      expect(el.dataset['tema']).toBeUndefined();
    }
  });
});
