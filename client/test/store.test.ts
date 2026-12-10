import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearStore } from '../src/store/store.ts';
import type { crearConexion } from '../src/store/conexion.ts';

type Opciones = Parameters<typeof crearConexion>[0];

let opts: Opciones;
const falsa = ((o: Opciones) => {
  opts = o;
  return { cerrar: vi.fn() };
}) as typeof crearConexion;

const nuevo = () => crearStore({ crearConexion: falsa, url: '/events' });
const stats = (t: number) => ({ t, reacciones: { aplauso: 0, corazon: 0, mente: 0, risa: 0 }, clientes: 2 });

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe('crearStore', () => {
  it('conecta con el identificador del cliente en la URL', () => {
    nuevo();
    expect(opts.url).toMatch(/^\/events\?c=[a-z0-9]{8,32}$/);
  });

  it('registrar anota en el visor un evento de otra conexión, sin tocar el estado', () => {
    const s = nuevo();
    const antes = s.estado();
    s.registrar('token', { texto: 'Hola ' });
    vi.advanceTimersByTime(250);
    expect(s.visor().map((e) => [e.evento, e.data])).toEqual([['token', '{"texto":"Hola "}']]);
    expect(s.estado()).toBe(antes);
  });

  it('300 eventos en un tick dejan las últimas 100 entradas y una sola notificación', () => {
    const s = nuevo();
    const avisos = vi.fn();
    s.suscribir(avisos);
    for (let i = 1; i <= 300; i++) opts.alEvento('stats', stats(i), '');
    expect(avisos).not.toHaveBeenCalled();
    vi.advanceTimersByTime(250);
    expect(avisos).toHaveBeenCalledTimes(1);
    const visor = s.visor();
    expect(visor).toHaveLength(100);
    expect(visor[0]?.n).toBe(201);
    expect(visor.at(-1)?.n).toBe(300);
    expect(s.estado().historial.at(-1)?.t).toBe(300);
  });

  it('el estado publicado no cambia hasta el volcado', () => {
    const s = nuevo();
    const antes = s.estado();
    opts.alEvento('stats', stats(1), '');
    expect(s.estado()).toBe(antes);
    vi.advanceTimersByTime(250);
    expect(s.estado()).not.toBe(antes);
  });

  it('al volver a abrirse tras una caída añade una entrada local con el último id', () => {
    const s = nuevo();
    opts.alEstado('abierto');
    opts.alEvento('mensaje', { texto: 'a' }, '3');
    opts.alEstado('conectando');
    opts.alEstado('abierto');
    vi.advanceTimersByTime(250);
    const ultima = s.visor().at(-1);
    expect(ultima?.evento).toBe('sistema');
    expect(ultima?.data).toContain('último id 3');
  });

  it('la primera apertura no genera entrada de reconexión', () => {
    const s = nuevo();
    opts.alEstado('abierto');
    vi.advanceTimersByTime(250);
    expect(s.visor()).toHaveLength(0);
  });

  it('cerrar() cierra la conexión y deja de notificar', () => {
    const s = nuevo();
    const avisos = vi.fn();
    s.suscribir(avisos);
    opts.alEvento('stats', stats(1), '');
    s.cerrar();
    vi.advanceTimersByTime(1000);
    expect(avisos).not.toHaveBeenCalled();
  });

  it('al perder la conexión anota «conexión perdida» una sola vez por caída', () => {
    const s = nuevo();
    opts.alEstado('abierto');
    opts.alEstado('conectando');
    opts.alEstado('cerrado');
    vi.advanceTimersByTime(250);
    const perdidas = s.visor().filter((e) => e.evento === 'sistema' && e.data.includes('conexión perdida'));
    expect(perdidas).toHaveLength(1);
  });

  describe('reloj local de la gráfica', () => {
    it('sin stats alarga la gráfica con un segundo a cero cada segundo', () => {
      const s = nuevo();
      opts.alEvento('estado', { clientes: 2, votacion: null, totales: [], historial: [stats(1)], epoca: 1, pagina: 'actividad' }, '');
      vi.advanceTimersByTime(250);
      const inicial = s.estado().historial.length;
      vi.advanceTimersByTime(3500);
      expect(s.estado().historial.length).toBeGreaterThanOrEqual(inicial + 2);
      expect(s.estado().historial.at(-1)?.reacciones.aplauso).toBe(0);
    });

    it('mientras llegan stats no inventa segundos', () => {
      const s = nuevo();
      for (let i = 1; i <= 6; i++) {
        opts.alEvento('stats', stats(i), '');
        vi.advanceTimersByTime(500);
      }
      expect(s.estado().historial).toHaveLength(6);
    });

    it('al cerrar el store deja de avanzar', () => {
      const s = nuevo();
      s.cerrar();
      vi.advanceTimersByTime(10_000);
      expect(s.estado().historial).toHaveLength(0);
    });
  });
});
