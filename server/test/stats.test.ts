import { describe, expect, it } from 'vitest';
import { Agregador } from '../src/stats.ts';

describe('Agregador', () => {
  it('agrega las reacciones del segundo y reinicia el cubo', () => {
    const a = new Agregador();
    a.registrar('aplauso');
    a.registrar('aplauso');
    a.registrar('aplauso');
    a.registrar('risa');
    expect(a.cerrarSegundo(1000, 5)).toEqual({
      t: 1000,
      reacciones: { aplauso: 3, risa: 1, corazon: 0, mente: 0 },
      clientes: 5,
    });
    expect(a.cerrarSegundo(2000, 5).reacciones).toEqual({ aplauso: 0, risa: 0, corazon: 0, mente: 0 });
  });

  it('el historial conserva solo los últimos 60 segundos', () => {
    const a = new Agregador();
    for (let i = 0; i < 70; i++) a.cerrarSegundo(i, 0);
    expect(a.historial).toHaveLength(60);
    expect(a.historial[0]?.t).toBe(10);
    expect(a.historial.at(-1)?.t).toBe(69);
  });

  it('reiniciar vacía historial y cubo', () => {
    const a = new Agregador();
    a.registrar('mente');
    a.cerrarSegundo(1, 1);
    a.registrar('mente');
    a.reiniciar();
    expect(a.historial).toEqual([]);
    expect(a.cerrarSegundo(2, 0).reacciones.mente).toBe(0);
  });
});
