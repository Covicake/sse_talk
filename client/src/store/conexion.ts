import { EVENTOS_REGISTRO } from '@sse-talk/shared';
import type { EstadoConexion } from './reductor.ts';

export interface EventSourceLike {
  readyState: number;
  onopen: (() => void) | null;
  onerror: (() => void) | null;
  addEventListener(tipo: string, cb: (e: MessageEvent) => void): void;
  close(): void;
}

export const EVENTOS = ['estado', 'stats', 'mensaje', 'votacion', 'votos', 'pagina'] as const;

/** Espera exponencial de hasta 15 s, con aleatoriedad del 50 % al 100 % para no reconectar todos a la vez. */
export const backoffPorDefecto = (intento: number, azar: () => number = Math.random): number =>
  Math.min(1000 * 2 ** intento, 15000) * (0.5 + azar() * 0.5);

const CERRADO = 2;

export function crearConexion(o: {
  url: string;
  fabrica?: (url: string) => EventSourceLike;
  backoff?: (intento: number) => number;
  alEvento: (evento: string, data: unknown, id: string) => void;
  alEstado: (e: EstadoConexion) => void;
}): { cerrar(): void } {
  const fabrica = o.fabrica ?? ((u: string) => new EventSource(u) as unknown as EventSourceLike);
  const backoff = o.backoff ?? backoffPorDefecto;
  let actual: EventSourceLike | undefined;
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  let intentos = 0;
  let parada = false;
  let ultimoId = '';

  const abrir = (): void => {
    // Un EventSource nuevo no manda Last-Event-ID: se lo pasamos por la URL para no perder lo emitido durante la caída.
    const url = ultimoId ? `${o.url}${o.url.includes('?') ? '&' : '?'}lastEventId=${encodeURIComponent(ultimoId)}` : o.url;
    const es = fabrica(url);
    actual = es;
    es.onopen = () => {
      intentos = 0;
      o.alEstado('abierto');
    };
    es.onerror = () => {
      if (parada) return;
      if (es.readyState !== CERRADO) return o.alEstado('conectando'); // el navegador está reintentando solo
      // El navegador se rindió (por ejemplo, tras un 502 durante un despliegue): reintentamos nosotros.
      o.alEstado('cerrado');
      es.close();
      temporizador = setTimeout(() => {
        if (parada) return;
        o.alEstado('conectando');
        abrir();
      }, backoff(intentos++));
    };
    for (const tipo of EVENTOS) {
      es.addEventListener(tipo, (e) => {
        let data: unknown;
        try {
          data = JSON.parse(e.data as string);
        } catch {
          return;
        }
        // lastEventId persiste entre eventos: en los que el servidor no numera repite el último id recibido.
        const id = (EVENTOS_REGISTRO as readonly string[]).includes(tipo) ? e.lastEventId : '';
        if (id) ultimoId = id;
        o.alEvento(tipo, data, id);
      });
    }
  };

  abrir();
  return {
    cerrar() {
      parada = true;
      clearTimeout(temporizador);
      actual?.close();
    },
  };
}
