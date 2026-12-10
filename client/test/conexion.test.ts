import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backoffPorDefecto, crearConexion, type EventSourceLike } from '../src/store/conexion.ts';

class Falso implements EventSourceLike {
  static instancias: Falso[] = [];
  readyState = 0;
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  cerrado = false;
  url: string;
  escuchas = new Map<string, (e: MessageEvent) => void>();
  constructor(url: string) {
    this.url = url;
    Falso.instancias.push(this);
  }
  addEventListener(tipo: string, cb: (e: MessageEvent) => void) {
    this.escuchas.set(tipo, cb);
  }
  close() {
    this.cerrado = true;
    this.readyState = 2;
  }
  abrir() {
    this.readyState = 1;
    this.onopen?.();
  }
  fallar(readyState: number) {
    this.readyState = readyState;
    this.onerror?.();
  }
  emitir(tipo: string, data: unknown, id = '') {
    this.escuchas.get(tipo)?.({ data: JSON.stringify(data), lastEventId: id } as MessageEvent);
  }
}

const crear = (backoff = vi.fn((_n: number) => 1000)) => {
  const alEvento = vi.fn();
  const alEstado = vi.fn();
  const c = crearConexion({ url: '/events?c=abc', fabrica: (u) => new Falso(u), backoff, alEvento, alEstado });
  return { c, alEvento, alEstado, backoff };
};

beforeEach(() => {
  Falso.instancias = [];
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe('crearConexion', () => {
  it('onopen avisa de abierto', () => {
    const { alEstado } = crear();
    Falso.instancias[0]?.abrir();
    expect(alEstado).toHaveBeenLastCalledWith('abierto');
  });

  it('un error mientras el navegador reintenta no crea otra conexión', () => {
    const { alEstado } = crear();
    Falso.instancias[0]?.fallar(0);
    expect(alEstado).toHaveBeenLastCalledWith('conectando');
    expect(Falso.instancias).toHaveLength(1);
  });

  it('un error fatal marca cerrado y reconecta tras el backoff', () => {
    const { alEstado } = crear();
    Falso.instancias[0]?.fallar(2);
    expect(alEstado).toHaveBeenLastCalledWith('cerrado');
    expect(Falso.instancias).toHaveLength(1);
    vi.advanceTimersByTime(1000);
    expect(Falso.instancias).toHaveLength(2);
    expect(alEstado).toHaveBeenLastCalledWith('conectando');
  });

  it('el contador de intentos crece con los fallos y se reinicia al abrir', () => {
    const { backoff } = crear();
    Falso.instancias[0]?.fallar(2);
    vi.advanceTimersByTime(1000);
    Falso.instancias[1]?.fallar(2);
    vi.advanceTimersByTime(1000);
    Falso.instancias[2]?.abrir();
    Falso.instancias[2]?.fallar(2);
    expect(backoff.mock.calls.map((c) => c[0])).toEqual([0, 1, 0]);
  });

  it('reenvía los seis eventos con su lastEventId', () => {
    const { alEvento } = crear();
    const es = Falso.instancias[0];
    for (const tipo of ['estado', 'stats', 'mensaje', 'votacion', 'votos', 'pagina']) expect(es?.escuchas.has(tipo)).toBe(true);
    es?.emitir('mensaje', { texto: 'x' }, '7');
    expect(alEvento).toHaveBeenCalledWith('mensaje', { texto: 'x' }, '7');
  });

  it('solo pasa el id en los eventos de registro: lastEventId persiste en los de estado', () => {
    const { alEvento } = crear();
    const es = Falso.instancias[0];
    es?.emitir('stats', { t: 1 }, '7');
    es?.emitir('estado', {}, '7');
    es?.emitir('votos', { totales: [] }, '7');
    es?.emitir('pagina', { pagina: 'texto' }, '7');
    expect(alEvento.mock.calls.map((c) => [c[0], c[2]])).toEqual([
      ['stats', ''],
      ['estado', ''],
      ['votos', '7'],
      ['pagina', '7'],
    ]);
  });

  it('al reabrir por su cuenta pasa el último id de registro como lastEventId en la URL', () => {
    crear();
    const es = Falso.instancias[0];
    es?.emitir('mensaje', { texto: 'x' }, '5');
    es?.emitir('stats', { t: 1 }, '5');
    es?.fallar(2);
    vi.advanceTimersByTime(1000);
    expect(Falso.instancias[1]?.url).toBe('/events?c=abc&lastEventId=5');
  });

  it('sin ningún evento de registro no añade lastEventId al reabrir', () => {
    crear();
    Falso.instancias[0]?.fallar(2);
    vi.advanceTimersByTime(1000);
    expect(Falso.instancias[1]?.url).toBe('/events?c=abc');
  });

  it('ignora un data que no es JSON válido sin romper', () => {
    const { alEvento } = crear();
    const es = Falso.instancias[0];
    expect(() => es?.escuchas.get('stats')?.({ data: '{roto', lastEventId: '' } as MessageEvent)).not.toThrow();
    expect(alEvento).not.toHaveBeenCalled();
  });

  it('cerrar() cierra la conexión y cancela el reintento pendiente', () => {
    const { c } = crear();
    Falso.instancias[0]?.fallar(2);
    c.cerrar();
    vi.advanceTimersByTime(60_000);
    expect(Falso.instancias).toHaveLength(1);
    expect(Falso.instancias[0]?.cerrado).toBe(true);
  });
});

describe('backoffPorDefecto', () => {
  it('crece de forma exponencial hasta 15 s con aleatoriedad del 50 % al 100 %', () => {
    expect(backoffPorDefecto(0, () => 1)).toBe(1000);
    expect(backoffPorDefecto(0, () => 0)).toBe(500);
    expect(backoffPorDefecto(3, () => 1)).toBe(8000);
    expect(backoffPorDefecto(10, () => 1)).toBe(15000);
  });
});
