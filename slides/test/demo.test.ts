import { afterEach, describe, expect, it } from 'vitest';
import { montarAsistente, urlDemo } from '../src/demo.ts';
import { diapositivas } from '../src/diapositivas/index.ts';
import { demoVivo } from '../src/diapositivas/cierre.ts';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('urlDemo', () => {
  it('en la web usa la ruta local y desde un archivo apunta al servidor público', () => {
    expect(urlDemo('https:')).toBe('/demo/');
    expect(urlDemo('http:')).toBe('/demo/');
    expect(urlDemo('file:')).toBe('https://sse.covicake.com/demo/');
  });
});

describe('montarAsistente', () => {
  it('muestra solo la demo, a pantalla completa, sin nada del deck', () => {
    const raiz = document.createElement('div');
    document.body.appendChild(raiz);
    montarAsistente(raiz, 'https:');
    const marco = raiz.querySelector('iframe');
    expect(marco?.getAttribute('src')).toBe('/demo/');
    expect(marco?.classList.contains('marco-asistente')).toBe(true);
    expect(raiz.querySelectorAll('iframe')).toHaveLength(1);
    expect(raiz.querySelector('.lienzo, .progreso, .contador')).toBeNull();
    expect(document.title).toBe('SSE en directo');
  });
});

describe('la demo es la diapositiva siguiente al QR', () => {
  it('el orden es QR, demo en directo y cierre', () => {
    const ids = diapositivas.map((d) => d.id);
    const i = ids.indexOf('demo');
    expect(i).toBeGreaterThan(0);
    expect(ids[i + 1]).toBe('demo-vivo');
    expect(ids[i + 2]).toBe('cierre');
  });

  it('solo conecta con la demo al entrar y la suelta al salir', () => {
    const s = document.createElement('section');
    s.innerHTML = demoVivo.html;
    document.body.appendChild(s);
    const marco = s.querySelector('iframe') as HTMLIFrameElement;
    expect(marco.getAttribute('src') ?? 'about:blank').toBe('about:blank');
    const limpiar = demoVivo.entrar?.(s);
    expect(marco.getAttribute('src')).toBe('/demo/?tema=oscuro');
    if (typeof limpiar === 'function') limpiar();
    expect(marco.getAttribute('src')).toBe('about:blank');
  });

  it('en el deck la demo no roba el teclado: el marco no recibe clics', () => {
    expect(demoVivo.html).toContain('marco-demo');
    // La hoja de estilos le quita los eventos de puntero para que las flechas sigan llegando al deck.
    const css = require_css();
    expect(css).toMatch(/\.marco-demo\s*\{[^}]*pointer-events:\s*none/);
  });
});

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
function require_css(): string {
  return readFileSync(resolve(process.cwd(), 'src/estilos.css'), 'utf8');
}
