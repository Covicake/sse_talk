import type { ServerResponse } from 'node:http';
import { formatearEvento } from './sse.ts';

export const TEXTO_DEMO =
  'Server-Sent Events es una forma sencilla de que el servidor empuje datos al navegador usando una única petición HTTP que no termina. ' +
  'Cada trozo de texto llega como un evento, y si la conexión se corta, el navegador vuelve a conectar solo y retoma desde el último id que recibió. ' +
  'Así es como llegan, palabra a palabra, las respuestas de un asistente de IA.';

const TOKENS = TEXTO_DEMO.match(/\S+\s*/g) ?? [];

/** Simula la respuesta de un LLM: un evento `token` por palabra y un `fin` al terminar. */
export function transmitirTexto(res: ServerResponse, o: { retardoMs?: number } = {}): void {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'X-Accel-Buffering': 'no',
  });
  let i = 0;
  const parar = () => clearInterval(temporizador);
  const temporizador = setInterval(() => {
    try {
      if (i < TOKENS.length) {
        res.write(formatearEvento({ evento: 'token', data: { texto: TOKENS[i++] } }));
      } else {
        res.write(formatearEvento({ evento: 'fin', data: {} }));
        parar();
        res.end();
      }
    } catch {
      parar();
    }
  }, o.retardoMs ?? 40);
  // Si el cliente cierra (botón «parar»), no seguimos generando.
  res.on('close', parar);
}
