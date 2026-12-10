import { beforeEach, describe, expect, it } from 'vitest';
import type { Estado } from '@sse-talk/shared';
import { BufferReplay } from '../src/buffer.ts';
import { Hub, type Conexion } from '../src/hub.ts';

class ConexionFalsa implements Conexion {
  escrito: string[] = [];
  terminada = false;
  writableLength = 0;
  falla = false;
  #alCerrar: (() => void) | undefined;
  write(chunk: string): boolean {
    if (this.falla) throw new Error('EPIPE');
    this.escrito.push(chunk);
    return true;
  }
  end(): void {
    this.terminada = true;
  }
  on(_evento: 'close', cb: () => void): void {
    this.#alCerrar = cb;
  }
  cerrar(): void {
    this.#alCerrar?.();
  }
}

const estado: Estado = { clientes: 1, votacion: null, totales: [], historial: [], epoca: 1, pagina: 'entrada' };
const ctx = (extra: { ip?: string; lastEventId?: number } = {}) => ({
  ip: extra.ip ?? '1.1.1.1',
  lastEventId: extra.lastEventId,
  estado: () => estado,
});

let buffer: BufferReplay;
let ahora: number;
const crear = (o: Partial<ConstructorParameters<typeof Hub>[0]> = {}) =>
  new Hub({ buffer, maxConexiones: 10, maxPorIp: 10, ahora: () => ahora, ...o });

beforeEach(() => {
  buffer = new BufferReplay();
  ahora = 1_000;
});

describe('Hub.conectar', () => {
  it('escribe retry, el replay pendiente y el estado, en ese orden', () => {
    const hub = crear();
    for (let i = 0; i < 3; i++) hub.difundirRegistro('mensaje', { texto: String(i) });
    const c = new ConexionFalsa();
    expect(hub.conectar(c, ctx({ lastEventId: 1 }))).toBe('ok');
    expect(c.escrito[0]).toBe('retry: 3000\n\n');
    expect(c.escrito[1]).toContain('id: 2\n');
    expect(c.escrito[2]).toContain('id: 3\n');
    expect(c.escrito[3]).toMatch(/^event: estado\n/);
    expect(c.escrito).toHaveLength(4);
  });

  it('sin lastEventId no reenvía nada', () => {
    const hub = crear();
    hub.difundirRegistro('mensaje', {});
    const c = new ConexionFalsa();
    hub.conectar(c, ctx());
    expect(c.escrito).toHaveLength(2);
  });

  it('cuenta las conexiones y las libera al cerrarse', () => {
    const hub = crear();
    const c = new ConexionFalsa();
    hub.conectar(c, ctx());
    expect(hub.numClientes).toBe(1);
    c.cerrar();
    expect(hub.numClientes).toBe(0);
  });

  it('con un lastEventId anterior al inicio del buffer reenvía lo disponible sin fallar', () => {
    buffer = new BufferReplay(2);
    const hub = crear();
    for (let i = 0; i < 5; i++) hub.difundirRegistro('mensaje', { i });
    const c = new ConexionFalsa();
    expect(() => hub.conectar(c, ctx({ lastEventId: 0 }))).not.toThrow();
    expect(c.escrito).toHaveLength(4); // retry + 2 registros + estado
  });

  it('rechaza con lleno al superar maxConexiones o maxPorIp', () => {
    const hub = crear({ maxConexiones: 2, maxPorIp: 1 });
    expect(hub.conectar(new ConexionFalsa(), ctx({ ip: 'a' }))).toBe('ok');
    expect(hub.conectar(new ConexionFalsa(), ctx({ ip: 'a' }))).toBe('lleno');
    expect(hub.conectar(new ConexionFalsa(), ctx({ ip: 'b' }))).toBe('ok');
    expect(hub.conectar(new ConexionFalsa(), ctx({ ip: 'c' }))).toBe('lleno');
  });
});

describe('Hub.difundir', () => {
  it('difundirRegistro llega a todos con id y devuelve el id', () => {
    const hub = crear();
    const a = new ConexionFalsa();
    const b = new ConexionFalsa();
    hub.conectar(a, ctx());
    hub.conectar(b, ctx());
    const id = hub.difundirRegistro('mensaje', { texto: 'x' });
    expect(id).toBe(1);
    expect(a.escrito.at(-1)).toMatch(/^id: 1\nevent: mensaje\n/);
    expect(b.escrito.at(-1)).toBe(a.escrito.at(-1));
  });

  it('difundirEstado llega sin línea id y no entra en el buffer', () => {
    const hub = crear();
    const a = new ConexionFalsa();
    hub.conectar(a, ctx());
    hub.difundirEstado('stats', { t: 1 });
    expect(a.escrito.at(-1)).toBe('event: stats\ndata: {"t":1}\n\n');
    expect(buffer.ultimoId).toBe(0);
  });

  it('descarta al cliente lento sin afectar a los demás', () => {
    const hub = crear({ maxEscrituraPendiente: 100 });
    const lento = new ConexionFalsa();
    const normal = new ConexionFalsa();
    hub.conectar(lento, ctx());
    hub.conectar(normal, ctx());
    lento.writableLength = 101;
    hub.difundirRegistro('mensaje', {});
    expect(lento.terminada).toBe(true);
    expect(hub.numClientes).toBe(1);
    expect(normal.escrito.at(-1)).toMatch(/event: mensaje/);
  });

  it('descarta al cliente cuyo write lanza una excepción', () => {
    const hub = crear();
    const roto = new ConexionFalsa();
    const normal = new ConexionFalsa();
    hub.conectar(roto, ctx());
    hub.conectar(normal, ctx());
    roto.falla = true;
    expect(() => hub.difundirRegistro('mensaje', {})).not.toThrow();
    expect(hub.numClientes).toBe(1);
    expect(normal.escrito.at(-1)).toMatch(/event: mensaje/);
  });

  it('latido escribe un comentario ping a todos', () => {
    const hub = crear();
    const a = new ConexionFalsa();
    hub.conectar(a, ctx());
    hub.latido();
    expect(a.escrito.at(-1)).toBe(': ping\n\n');
  });
});

describe('Hub.cortar', () => {
  it('modo cerrar: manda retry, cierra todo, conserva el buffer y acepta conexiones nuevas', () => {
    const hub = crear();
    const a = new ConexionFalsa();
    hub.conectar(a, ctx());
    hub.difundirRegistro('mensaje', {});
    hub.cortar({ retryMs: 8000, modo: 'cerrar', duracionMs: 0 });
    expect(a.escrito.at(-1)).toBe('retry: 8000\n\n');
    expect(a.terminada).toBe(true);
    expect(hub.numClientes).toBe(0);
    expect(buffer.ultimoId).toBe(1);
    expect(hub.conectar(new ConexionFalsa(), ctx())).toBe('ok');
  });

  it('modo 503: bloquea las conexiones nuevas durante duracionMs', () => {
    const hub = crear();
    hub.cortar({ retryMs: 8000, modo: '503', duracionMs: 15_000 });
    expect(hub.conectar(new ConexionFalsa(), ctx())).toBe('bloqueado');
    ahora += 14_999;
    expect(hub.conectar(new ConexionFalsa(), ctx())).toBe('bloqueado');
    ahora += 2;
    expect(hub.conectar(new ConexionFalsa(), ctx())).toBe('ok');
  });

  it('es idempotente: sin clientes o dos veces seguidas no lanza', () => {
    const hub = crear();
    expect(() => hub.cortar({ retryMs: 8000, modo: 'cerrar', duracionMs: 0 })).not.toThrow();
    hub.conectar(new ConexionFalsa(), ctx());
    hub.cortar({ retryMs: 8000, modo: 'cerrar', duracionMs: 0 });
    expect(() => hub.cortar({ retryMs: 8000, modo: 'cerrar', duracionMs: 0 })).not.toThrow();
  });
});

describe('Hub.reiniciar', () => {
  it('vacía el buffer, no hace retroceder los ids y difunde un estado nuevo', () => {
    const hub = crear();
    const a = new ConexionFalsa();
    hub.conectar(a, ctx());
    hub.difundirRegistro('mensaje', {});
    hub.difundirRegistro('mensaje', {});
    hub.reiniciar({ clientes: 1, votacion: null, totales: [], historial: [], epoca: 1, pagina: 'entrada' });
    expect(a.escrito.at(-1)).toMatch(/^event: estado\n/);
    expect(buffer.desde(0)).toEqual([]);
    expect(hub.difundirRegistro('mensaje', {})).toBe(3);
  });
});

describe('Hub.conectar y el contador', () => {
  it('el estado inicial ya cuenta al cliente que se conecta', () => {
    const hub = crear();
    const c = new ConexionFalsa();
    hub.conectar(c, { ip: '1.1.1.1', estado: () => ({ ...estado, clientes: hub.numClientes }) });
    expect(c.escrito.at(-1)).toContain('"clientes":1');
  });

  it('si la escritura inicial falla, el cliente no queda registrado', () => {
    const hub = crear();
    const c = new ConexionFalsa();
    c.falla = true;
    expect(() => hub.conectar(c, ctx())).not.toThrow();
    expect(hub.numClientes).toBe(0);
  });
});
