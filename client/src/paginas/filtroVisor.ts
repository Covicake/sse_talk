import type { Pagina } from '@sse-talk/shared';
import type { EntradaVisor } from '../store/store.ts';

/** Qué eventos enseña el visor en cada página. `stats` solo en actividad: el resto de las veces es ruido. */
const POR_PAGINA: Record<Pagina, readonly string[]> = {
  entrada: ['estado', 'pagina', 'sistema'],
  difusion: ['mensaje', 'pagina', 'sistema'],
  actividad: ['stats', 'pagina', 'sistema'],
  votacion: ['votacion', 'votos', 'pagina', 'sistema'],
  corte: ['estado', 'mensaje', 'votacion', 'votos', 'pagina', 'sistema'],
  texto: ['token', 'fin', 'pagina', 'sistema'],
};

export const filtrarVisor = (entradas: EntradaVisor[], pagina: Pagina): EntradaVisor[] =>
  entradas.filter((e) => POR_PAGINA[pagina].includes(e.evento));
