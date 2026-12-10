import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EVENTOS_REGISTRO } from '@sse-talk/shared';
import { crearServidor } from '../../src/app.ts';
import { esperar, pedir } from '../ayudas.ts';

type Recibido = { evento: string; id: string; data: Record<string, unknown> };
type FuenteEventos = {
  addEventListener(tipo: string, cb: (e: { data: string; lastEventId: string }) => void): void;
  close(): void;
};
const EventSourceNode = (globalThis as unknown as { EventSource?: new (url: string) => FuenteEventos }).EventSource;

const TOKEN = 'ensayo';
const EVENTOS = ['estado', 'stats', 'mensaje', 'votacion', 'votos', 'pagina'];
const cid = (n: number) => `ensayo${String(n).padStart(4, '0')}`;

let base = '';
let app: ReturnType<typeof crearServidor>;
const clientes: Array<{ id: number; fuente: FuenteEventos; recibidos: Recibido[] }> = [];

const admin = (ruta: string, cuerpo?: unknown) =>
  pedir(base, `/admin/${ruta}`, {
    metodo: 'POST',
    headers: { authorization: `Bearer ${TOKEN}` },
    ...(cuerpo === undefined ? {} : { cuerpo: JSON.stringify(cuerpo) }),
  });

beforeAll(async () => {
  if (!EventSourceNode) {
    throw new Error('EventSource no está disponible: ejecuta `npm run ensayo -w server` (activa --experimental-eventsource)');
  }
  app = crearServidor({
    port: 0, adminToken: TOKEN, maxConexiones: 50, maxPorIp: 50, trustProxy: false,
    latidoMs: 1_000_000, statsMs: 1_000_000,
  });
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
  for (const id of [1, 2, 3]) {
    const fuente = new EventSourceNode(`${base}/events?c=${cid(id)}`);
    const recibidos: Recibido[] = [];
    for (const tipo of EVENTOS) {
      fuente.addEventListener(tipo, (e) =>
        recibidos.push({
          evento: tipo,
          id: (EVENTOS_REGISTRO as readonly string[]).includes(tipo) ? e.lastEventId : '',
          data: JSON.parse(e.data) as Record<string, unknown>,
        }),
      );
    }
    clientes.push({ id, fuente, recibidos });
  }
});

afterAll(() => {
  clientes.forEach((c) => c.fuente.close());
  app?.detener();
});

const mensajes = (c: (typeof clientes)[number]) =>
  c.recibidos.filter((r) => r.evento === 'mensaje').map((r) => r.data['texto'] as string);

const paginas = (c: (typeof clientes)[number]) =>
  c.recibidos.filter((r) => r.evento === 'pagina').map((r) => r.data['pagina'] as string);

describe('ensayo de la demo', () => {
  it('los tres clientes conectan y reciben el estado', async () => {
    await esperar(() => expect(clientes.every((c) => c.recibidos.some((r) => r.evento === 'estado'))).toBe(true), 5000);
  });

  it('un mensaje del presentador llega a todos', async () => {
    await admin('mensaje', { texto: 'hola' });
    await esperar(() => expect(clientes.every((c) => mensajes(c).includes('hola'))).toBe(true), 5000);
  });

  it('la votación suma los votos y todos ven los mismos totales', async () => {
    await admin('votacion', { pregunta: '¿Qué usabas?', opciones: ['polling', 'ws'] });
    const opciones = [0, 1, 1];
    for (const [i, opcion] of opciones.entries()) {
      const r = await pedir(base, '/voto', {
        metodo: 'POST', cuerpo: JSON.stringify({ opcion }), headers: { 'x-cliente': cid(i + 1) },
      });
      expect(r.status).toBe(204);
    }
    await esperar(
      () =>
        clientes.forEach((c) => {
          const ultimo = c.recibidos.filter((r) => r.evento === 'votos').at(-1);
          expect(ultimo?.data['totales']).toEqual([1, 2]);
        }),
      5000,
    );
  });

  for (let ciclo = 1; ciclo <= 5; ciclo++) {
    it(`corte ${ciclo} de 5: cada cliente reconecta solo y recupera exactamente lo perdido, sin duplicados`, async () => {
      const textos = ['a', 'b', 'c'].map((s) => `c${ciclo}-${s}`);
      expect((await admin('corte', { retryMs: 1000 })).status).toBe(200);
      for (const texto of textos) await admin('mensaje', { texto }); // mientras están desconectados
      await esperar(() => expect(clientes.every((c) => textos.every((t) => mensajes(c).includes(t)))).toBe(true), 8000);
      for (const c of clientes) {
        const propios = mensajes(c).filter((t) => t.startsWith(`c${ciclo}-`));
        expect(propios).toEqual(textos);
      }
    });
  }

  it('las páginas cambiadas durante un corte se recuperan: todos terminan en la página final', async () => {
    await admin('pagina', { pagina: 'votacion' });
    await esperar(() => expect(clientes.every((c) => paginas(c).at(-1) === 'votacion')).toBe(true), 5000);
    expect((await admin('corte', { retryMs: 1000 })).status).toBe(200);
    await admin('pagina', { pagina: 'actividad' }); // mientras están desconectados
    await admin('pagina', { pagina: 'texto' });
    await esperar(() => expect(clientes.every((c) => paginas(c).at(-1) === 'texto')).toBe(true), 8000);
    for (const c of clientes) {
      const ultimoEstado = c.recibidos.filter((r) => r.evento === 'estado').at(-1);
      expect(ultimoEstado?.data['pagina']).toBe('texto');
    }
  });

  it('al terminar no hay mensajes duplicados en ningún cliente', () => {
    for (const c of clientes) {
      const todos = mensajes(c);
      expect(new Set(todos).size).toBe(todos.length);
    }
  });
});
