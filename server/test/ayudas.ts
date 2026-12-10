import { request } from 'node:http';
import { vi } from 'vitest';

export type EventoRecibido = { id?: string; evento: string; data: unknown };

function parsear(bloque: string): EventoRecibido | undefined {
  let id: string | undefined;
  let evento = 'message';
  let data: string | undefined;
  for (const linea of bloque.split('\n')) {
    if (linea.startsWith(':')) continue;
    const i = linea.indexOf(':');
    if (i < 0) continue;
    const campo = linea.slice(0, i);
    const valor = linea.slice(i + 1).replace(/^ /, '');
    if (campo === 'id') id = valor;
    else if (campo === 'event') evento = valor;
    else if (campo === 'data') data = valor;
  }
  if (data === undefined) return undefined;
  return { ...(id !== undefined ? { id } : {}), evento, data: JSON.parse(data) };
}

/** Cliente SSE mínimo para los tests, basado en fetch y lectura en streaming. */
export async function abrirSSE(
  url: string,
  opts: { lastEventId?: string; headers?: Record<string, string> } = {},
) {
  const ac = new AbortController();
  const res = await fetch(url, {
    signal: ac.signal,
    headers: { ...(opts.lastEventId ? { 'Last-Event-ID': opts.lastEventId } : {}), ...opts.headers },
  });
  const eventos: EventoRecibido[] = [];
  let crudo = '';
  let terminado = false;
  void (async () => {
    try {
      const lector = res.body?.getReader();
      if (!lector) return;
      const dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { done, value } = await lector.read();
        if (done) break;
        const trozo = dec.decode(value, { stream: true });
        crudo += trozo;
        buf += trozo;
        let i: number;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const ev = parsear(buf.slice(0, i));
          buf = buf.slice(i + 2);
          if (ev) eventos.push(ev);
        }
      }
    } catch {
      // abortado por el test
    } finally {
      terminado = true;
    }
  })();
  return {
    res,
    eventos,
    get crudo() {
      return crudo;
    },
    get terminado() {
      return terminado;
    },
    cerrar: () => ac.abort(),
  };
}

export const esperar = <T>(cb: () => T, timeout = 2000) => vi.waitFor(cb, { timeout, interval: 10 });

export type Respuesta = { status: number; headers: Record<string, string | string[] | undefined>; texto: string };

/** Petición HTTP sin normalizar la ruta ni restringir cabeceras (fetch haría ambas cosas). */
export function pedir(
  base: string,
  ruta: string,
  o: { metodo?: string; cuerpo?: string; headers?: Record<string, string> } = {},
): Promise<Respuesta> {
  const url = new URL(base);
  return new Promise((resolve, reject) => {
    const req = request(
      { host: url.hostname, port: url.port, path: ruta, method: o.metodo ?? 'GET', headers: o.headers },
      (res) => {
        const trozos: Buffer[] = [];
        res.on('data', (c: Buffer) => trozos.push(c));
        res.on('end', () =>
          resolve({ status: res.statusCode ?? 0, headers: res.headers, texto: Buffer.concat(trozos).toString() }),
        );
      },
    );
    req.on('error', reject);
    req.end(o.cuerpo);
  });
}
