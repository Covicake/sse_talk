import { describe, expect, it } from 'vitest';
import { aplicarPaso } from '../src/deck.ts';

const seccion = () => {
  const s = document.createElement('section');
  s.innerHTML = '<p data-paso="1">uno</p><p data-paso="2">dos</p><p>siempre</p>';
  return s;
};
const visibles = (s: HTMLElement) => Array.from(s.querySelectorAll('[data-paso]')).map((e) => e.classList.contains('visible'));

describe('aplicarPaso', () => {
  it('muestra solo los elementos cuyo paso ya ha llegado', () => {
    const s = seccion();
    aplicarPaso(s, 0);
    expect(visibles(s)).toEqual([false, false]);
    aplicarPaso(s, 1);
    expect(visibles(s)).toEqual([true, false]);
    aplicarPaso(s, 2);
    expect(visibles(s)).toEqual([true, true]);
  });
  it('al retroceder vuelve a ocultar', () => {
    const s = seccion();
    aplicarPaso(s, 2);
    aplicarPaso(s, 1);
    expect(visibles(s)).toEqual([true, false]);
  });
  it('los elementos sin data-paso no se tocan', () => {
    const s = seccion();
    aplicarPaso(s, 0);
    expect(s.querySelector('p:not([data-paso])')?.classList.contains('visible')).toBe(false);
  });
});
