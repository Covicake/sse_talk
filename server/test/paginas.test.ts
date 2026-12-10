import { describe, expect, it } from 'vitest';
import { PAGINAS } from '@sse-talk/shared';
import { GestorPagina } from '../src/paginas.ts';

describe('GestorPagina', () => {
  it('empieza en la primera página', () => {
    expect(new GestorPagina().actual).toBe(PAGINAS[0]);
    expect(PAGINAS[0]).toBe('entrada');
  });

  it('ir() cambia a una página concreta', () => {
    const g = new GestorPagina();
    g.ir('actividad');
    expect(g.actual).toBe('actividad');
  });

  it('siguiente y anterior recorren las páginas sin salirse de los extremos', () => {
    const g = new GestorPagina();
    expect(g.anterior()).toBe('entrada');
    expect(g.siguiente()).toBe('difusion');
    expect(g.siguiente()).toBe('actividad');
    for (let i = 0; i < 10; i++) g.siguiente();
    expect(g.actual).toBe('texto');
    expect(g.siguiente()).toBe('texto');
    expect(g.anterior()).toBe('corte');
  });

  it('reiniciar vuelve a la primera', () => {
    const g = new GestorPagina();
    g.ir('texto');
    g.reiniciar();
    expect(g.actual).toBe('entrada');
  });
});
