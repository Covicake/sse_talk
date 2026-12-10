import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { diapositivas } from '../src/diapositivas/index.ts';
import { ejemplos, portada, pregunta } from '../src/diapositivas/inicio.ts';
import { largo, polling, websocket } from '../src/diapositivas/alternativas.ts';
import { limites } from '../src/diapositivas/fiabilidad.ts';
import type { Diapositiva } from '../src/deck.ts';

beforeEach(() => {
  vi.useFakeTimers();
  // jsdom no implementa la Web Animations API
  (Element.prototype as unknown as { animate: () => object }).animate = () => ({});
});
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

const leerCss = () => readFileSync(resolve(process.cwd(), 'src/estilos.css'), 'utf8');

const montar = (d: Diapositiva) => {
  const s = document.createElement('section');
  s.innerHTML = d.html;
  document.body.appendChild(s);
  return s;
};
const q = <T extends HTMLElement>(s: HTMLElement, sel: string) => s.querySelector(sel) as T;

describe('las animaciones terminan y no se repiten', () => {
  it.each(diapositivas.map((d) => [d.id, d] as const))('«%s» no deja temporizadores vivos una vez terminada', (_id, d) => {
    const s = montar(d);
    const limpiar = d.entrar?.(s);
    d.alPaso?.(s, d.pasos ?? 0);
    vi.advanceTimersByTime(300_000);
    expect(vi.getTimerCount()).toBe(0);
    if (typeof limpiar === 'function') limpiar();
  });

  it('ninguna animación CSS se repite sin fin', () => {
    const css = leerCss();
    expect(css).not.toMatch(/infinite/);
  });
});

describe('portada y pregunta', () => {
  it('la portada ya no lleva ninguna palabra del revés', () => {
    expect(portada.html).not.toContain('giro');
    expect(leerCss()).not.toContain('rotate(180deg)');
  });

  it('la pregunta escribe el texto una vez, entero, y quita el cursor al terminar', () => {
    const s = montar(pregunta);
    pregunta.entrar?.(s);
    vi.advanceTimersByTime(60_000);
    expect(q(s, '[data-salida]').textContent).toContain('vuelve a conectar solo.');
    expect(q<HTMLElement>(s, '.cursor').hidden).toBe(true);
  });
});

describe('ejemplos: cada animación arranca cuando su tarjeta se hace visible', () => {
  it('sin pasos no se mueve nada', () => {
    const s = montar(ejemplos);
    ejemplos.entrar?.(s);
    ejemplos.alPaso?.(s, 0);
    vi.advanceTimersByTime(8000);
    expect(q(s, '[data-logs]').children.length).toBe(0);
    expect(q(s, '[data-ia]').textContent).toBe('');
    expect(s.querySelectorAll('.corre')).toHaveLength(0);
  });

  it('al llegar al paso de una tarjeta arranca la suya y no las siguientes', () => {
    const s = montar(ejemplos);
    ejemplos.entrar?.(s);
    ejemplos.alPaso?.(s, 3);
    vi.advanceTimersByTime(1500);
    expect(q(s, '[data-paso="3"]').classList.contains('corre')).toBe(true);
    expect(q(s, '[data-paso="4"]').classList.contains('corre')).toBe(false);
    expect(q(s, '[data-logs]').children.length).toBe(0);
    ejemplos.alPaso?.(s, 5);
    vi.advanceTimersByTime(1500);
    expect(q(s, '[data-logs]').children.length).toBeGreaterThan(0);
    expect(q(s, '[data-ia]').textContent).toBe('');
  });

  it('los logs dejan de añadir líneas y solo caben cinco', () => {
    const s = montar(ejemplos);
    ejemplos.entrar?.(s);
    ejemplos.alPaso?.(s, 5);
    vi.advanceTimersByTime(60_000);
    const n = q(s, '[data-logs]').children.length;
    expect(n).toBe(5);
    vi.advanceTimersByTime(60_000);
    expect(q(s, '[data-logs]').children.length).toBe(n);
  });

  it('volver atrás y avanzar no reinicia lo que ya terminó', () => {
    const s = montar(ejemplos);
    ejemplos.entrar?.(s);
    ejemplos.alPaso?.(s, 6);
    vi.advanceTimersByTime(60_000);
    const texto = q(s, '[data-ia]').textContent;
    ejemplos.alPaso?.(s, 2);
    ejemplos.alPaso?.(s, 6);
    vi.advanceTimersByTime(60_000);
    expect(q(s, '[data-ia]').textContent).toBe(texto);
  });
});

describe('escenas de red: terminan con el recuento final', () => {
  it('polling hace seis peticiones y la última trae datos', () => {
    const s = montar(polling);
    polling.entrar?.(s);
    vi.advanceTimersByTime(120_000);
    expect(q(s, '[data-n]').textContent).toBe('6');
    expect(q(s, '[data-vacias]').textContent).toBe('5');
  });
  it('long polling hace dos peticiones largas', () => {
    const s = montar(largo);
    largo.entrar?.(s);
    vi.advanceTimersByTime(120_000);
    expect(q(s, '[data-n]').textContent).toBe('2');
    expect(q(s, '[data-estado]').textContent).toBe('');
  });
  it('websocket intercambia ocho mensajes', () => {
    const s = montar(websocket);
    websocket.entrar?.(s);
    vi.advanceTimersByTime(120_000);
    expect(q(s, '[data-n]').textContent).toBe('8');
  });
  it('salir de la diapositiva cancela lo que falta', () => {
    const s = montar(polling);
    const limpiar = polling.entrar?.(s);
    vi.advanceTimersByTime(3000);
    if (typeof limpiar === 'function') limpiar();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('límites: dos grupos y ocho puntos', () => {
  it('rotula protocolo y operación con cuatro tarjetas cada uno', () => {
    const s = montar(limites);
    expect(limites.pasos).toBe(2);
    expect(s.querySelectorAll('.grupo')).toHaveLength(2);
    expect(s.querySelectorAll('.grupo .tarjeta')).toHaveLength(8);
    expect(s.textContent).toContain('502');
  });
});
