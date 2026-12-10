import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { largo, polling, websocket } from '../src/diapositivas/alternativas.ts';
import { sseIdea } from '../src/diapositivas/sse.ts';
import { ejes } from '../src/diapositivas/inicio.ts';
import { aplicarPaso } from '../src/deck.ts';
import type { Diapositiva } from '../src/deck.ts';

const ficha = (d: Diapositiva) => {
  const s = document.createElement('section');
  s.innerHTML = d.html;
  return [...s.querySelectorAll<HTMLElement>('.vara')].map((v) => ({
    paso: v.dataset['paso'],
    nombre: v.querySelector('h3')?.textContent,
    nivel: ['bien', 'medio', 'mal'].find((n) => v.classList.contains(n)),
    texto: v.querySelector('p')?.textContent ?? '',
  }));
};

const esperado: Array<[string, Diapositiva, string[]]> = [
  ['polling', polling, ['mal', 'mal', 'bien']],
  ['long polling', largo, ['bien', 'medio', 'medio']],
  ['websocket', websocket, ['bien', 'bien', 'mal']],
  ['sse', sseIdea, ['bien', 'bien', 'bien']],
];

describe('cada alternativa se mide con las tres varas de la diapositiva «ejes»', () => {
  const nombresEjes = [...new DOMParser().parseFromString(ejes.html, 'text/html').querySelectorAll('.eje h3')].map((h) => h.textContent);

  it.each(esperado)('%s: latencia, carga y complejidad, en ese orden y con un paso cada una', (_n, d, niveles) => {
    const f = ficha(d);
    expect(f.map((v) => v.nombre)).toEqual(nombresEjes);
    expect(f.map((v) => v.paso)).toEqual(['1', '2', '3']);
    expect(f.map((v) => v.nivel)).toEqual(niveles);
    for (const v of f) expect(v.texto.length).toBeGreaterThan(10);
    expect(d.pasos).toBe(3);
  });

  it('los pasos revelan una vara cada vez', () => {
    const s = document.createElement('section');
    s.innerHTML = polling.html;
    aplicarPaso(s, 2);
    expect([...s.querySelectorAll('.vara.visible')]).toHaveLength(2);
  });

  it('el CSS define la ficha y los tres niveles', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/estilos.css'), 'utf8');
    for (const c of ['.varas', '.vara.bien', '.vara.medio', '.vara.mal']) expect(css).toContain(c);
  });
});

describe('al llegar a la vara «Carga», polling y long polling pasan a varios clientes', () => {
  const montar = (d: Diapositiva) => {
    const s = document.createElement('section');
    s.innerHTML = d.html;
    document.body.appendChild(s);
    return s;
  };
  const q = (s: HTMLElement, sel: string) => s.querySelector(sel) as HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    (Element.prototype as unknown as { animate: () => object }).animate = () => ({});
  });
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('polling: antes de «Carga» se ve un cliente; con «Carga», seis, y acaba saturando al servidor', () => {
    const s = montar(polling);
    const limpiar = polling.entrar?.(s);
    polling.alPaso?.(s, 1);
    expect(q(s, '[data-multitud]').classList.contains('oculto')).toBe(true);
    polling.alPaso?.(s, 2);
    expect(q(s, '[data-multitud]').classList.contains('oculto')).toBe(false);
    expect(q(s, '[data-escena]').classList.contains('oculto')).toBe(true);
    vi.advanceTimersByTime(60_000);
    expect(q(s, '[data-cuenta]').textContent).toBe('48');
    expect(q(s, '[data-servidor]').classList.contains('saturado')).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    if (typeof limpiar === 'function') limpiar();
  });

  it('long polling: seis conexiones colgadas, servidor ocupado pero no saturado', () => {
    const s = montar(largo);
    largo.entrar?.(s);
    largo.alPaso?.(s, 2);
    vi.advanceTimersByTime(60_000);
    expect(q(s, '[data-cuenta]').textContent).toBe('6');
    expect(s.querySelectorAll('.hilo.abierto')).toHaveLength(6);
    expect(q(s, '[data-servidor]').classList.contains('ocupado')).toBe(true);
    expect(q(s, '[data-servidor]').classList.contains('saturado')).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('volver a un paso anterior a «Carga» deja la escena de un cliente y cancela lo pendiente', () => {
    const s = montar(polling);
    polling.entrar?.(s);
    polling.alPaso?.(s, 2);
    vi.advanceTimersByTime(2000);
    polling.alPaso?.(s, 1);
    expect(vi.getTimerCount()).toBe(0);
    expect(q(s, '[data-escena]').classList.contains('oculto')).toBe(false);
  });
});
