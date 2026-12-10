import { describe, expect, it } from 'vitest';
import { GestorVotacion } from '../src/votacion.ts';

const abrirBasica = (g: GestorVotacion) => g.abrir('¿Qué usabas?', ['polling', 'websockets', 'nada']);

describe('GestorVotacion', () => {
  it('sin votación abierta, votar devuelve cerrada', () => {
    const g = new GestorVotacion();
    expect(g.actual).toBeNull();
    expect(g.votar('c1', 0)).toBe('cerrada');
  });

  it('cuenta un voto válido', () => {
    const g = new GestorVotacion();
    abrirBasica(g);
    expect(g.votar('c1', 1)).toBe('ok');
    expect(g.totales).toEqual([0, 1, 0]);
    expect(g.actual).toEqual({ pregunta: '¿Qué usabas?', opciones: ['polling', 'websockets', 'nada'], abierta: true });
  });

  it('rechaza el segundo voto del mismo cliente sin cambiar nada', () => {
    const g = new GestorVotacion();
    abrirBasica(g);
    g.votar('c1', 1);
    expect(g.votar('c1', 2)).toBe('duplicado');
    expect(g.totales).toEqual([0, 1, 0]);
  });

  it('rechaza opciones fuera de rango', () => {
    const g = new GestorVotacion();
    abrirBasica(g);
    expect(g.votar('c1', 3)).toBe('invalida');
    expect(g.votar('c1', -1)).toBe('invalida');
    expect(g.totales).toEqual([0, 0, 0]);
  });

  it('tras cerrar no admite votos y marca abierta=false', () => {
    const g = new GestorVotacion();
    abrirBasica(g);
    g.votar('c1', 0);
    g.cerrar();
    expect(g.votar('c2', 0)).toBe('cerrada');
    expect(g.actual?.abierta).toBe(false);
    expect(g.totales).toEqual([1, 0, 0]);
  });

  it('abrir una votación nueva permite votar otra vez y pone los totales a cero', () => {
    const g = new GestorVotacion();
    abrirBasica(g);
    g.votar('c1', 0);
    g.abrir('Otra', ['a', 'b']);
    expect(g.totales).toEqual([0, 0]);
    expect(g.votar('c1', 1)).toBe('ok');
  });

  it('reiniciar deja sin votación', () => {
    const g = new GestorVotacion();
    abrirBasica(g);
    g.reiniciar();
    expect(g.actual).toBeNull();
    expect(g.totales).toEqual([]);
  });
});
