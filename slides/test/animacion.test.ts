import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cada, crearSecuencia, escribir, repetir } from '../src/animacion.ts';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('escribir', () => {
  it('va añadiendo una palabra cada intervalo, como el streaming de un LLM', () => {
    const el = document.createElement('p');
    escribir(el, 'uno dos tres', 100);
    expect(el.textContent).toBe('');
    vi.advanceTimersByTime(100);
    expect(el.textContent).toBe('uno ');
    vi.advanceTimersByTime(100);
    expect(el.textContent).toBe('uno dos ');
    vi.advanceTimersByTime(1000);
    expect(el.textContent).toBe('uno dos tres');
  });

  it('avisa al terminar y deja de usar temporizadores', () => {
    const el = document.createElement('p');
    const fin = vi.fn();
    escribir(el, 'a b', 50, fin);
    vi.advanceTimersByTime(500);
    expect(fin).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('cancelar detiene la escritura', () => {
    const el = document.createElement('p');
    const parar = escribir(el, 'uno dos tres', 100);
    vi.advanceTimersByTime(100);
    parar();
    vi.advanceTimersByTime(1000);
    expect(el.textContent).toBe('uno ');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('con un texto vacío termina sin error', () => {
    const fin = vi.fn();
    escribir(document.createElement('p'), '', 50, fin);
    vi.advanceTimersByTime(100);
    expect(fin).toHaveBeenCalledTimes(1);
  });
});

describe('cada', () => {
  it('repite la función y la limpieza la detiene', () => {
    const f = vi.fn();
    const parar = cada(f, 100);
    vi.advanceTimersByTime(350);
    expect(f).toHaveBeenCalledTimes(3);
    parar();
    vi.advanceTimersByTime(1000);
    expect(f).toHaveBeenCalledTimes(3);
  });
});

describe('repetir', () => {
  it('ejecuta la función un número fijo de veces y avisa al terminar', () => {
    const f = vi.fn();
    const fin = vi.fn();
    repetir(f, 100, 4, fin);
    vi.advanceTimersByTime(1000);
    expect(f).toHaveBeenCalledTimes(4);
    expect(fin).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('cancelar la detiene antes de tiempo', () => {
    const f = vi.fn();
    const parar = repetir(f, 100, 10);
    vi.advanceTimersByTime(250);
    parar();
    vi.advanceTimersByTime(2000);
    expect(f).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('crearSecuencia', () => {
  it('programa pasos en el tiempo y parar() cancela los que faltan', () => {
    const s = crearSecuencia();
    const a = vi.fn();
    const b = vi.fn();
    s.tras(a, 100);
    s.tras(b, 500);
    vi.advanceTimersByTime(200);
    expect(a).toHaveBeenCalledTimes(1);
    s.parar();
    vi.advanceTimersByTime(1000);
    expect(b).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
  it('un paso puede programar el siguiente y todo termina sin temporizadores', () => {
    const s = crearSecuencia();
    const orden: number[] = [];
    s.tras(() => {
      orden.push(1);
      s.tras(() => orden.push(2), 100);
    }, 100);
    vi.advanceTimersByTime(1000);
    expect(orden).toEqual([1, 2]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
