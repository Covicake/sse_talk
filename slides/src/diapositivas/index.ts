import type { Diapositiva } from '../deck.ts';
import { cierre, demo, demoVivo } from './cierre.ts';
import { balanza, criterio, limites, llm, reconexion } from './fiabilidad.ts';
import { ejemplos, ejes, http, portada, pregunta } from './inicio.ts';
import { infra, largo, polling, websocket } from './alternativas.ts';
import { cliente, protocolo, react, servidor, sseIdea } from './sse.ts';

/** Orden de la charla; sigue docs/guion.md. */
export const diapositivas: Diapositiva[] = [
  portada, pregunta,                                   // 0: apertura
  http, ejemplos, ejes,                                // 1: el problema
  polling, largo, websocket, infra,                    // 2: las alternativas
  sseIdea, protocolo, servidor, cliente, react,        // 3 a 5: SSE, protocolo y cliente
  reconexion,                                          // 6: reconexión
  balanza, criterio,                                   // 7: SSE frente a WebSockets
  llm,                                                 // 8: casos y LLM
  limites,                                             // 9: límites
  demo, demoVivo, cierre,                              // 10 y 11: QR, demo en directo y cierre
];
