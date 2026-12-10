import { PAGINAS, TIPOS_REACCION, type Pagina, type Stats, type TipoReaccion, type Votacion } from '@sse-talk/shared';

export type EstadoConexion = 'conectando' | 'abierto' | 'cerrado';

export type EstadoApp = {
  conexion: EstadoConexion;
  clientes: number;
  historial: Stats[];
  votacion: Votacion | null;
  totales: number[];
  ultimoMensaje: { id: number; texto: string } | null;
  epoca: number | null;
  pagina: Pagina;
};

export const estadoInicial: EstadoApp = {
  conexion: 'conectando',
  clientes: 0,
  historial: [],
  votacion: null,
  totales: [],
  ultimoMensaje: null,
  epoca: null,
  pagina: PAGINAS[0],
};

export type Accion =
  | { tipo: 'conexion'; estado: EstadoConexion }
  | { tipo: 'tick'; t: number }
  | { tipo: 'evento'; evento: string; data: unknown; id?: number };

const VENTANA = 60;

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
const esNumeros = (x: unknown): x is number[] => Array.isArray(x) && x.every((n) => typeof n === 'number');
const esPagina = (x: unknown): x is Pagina => PAGINAS.some((p) => p === x);
const segundoVacio = (): Record<TipoReaccion, number> =>
  Object.fromEntries(TIPOS_REACCION.map((t) => [t, 0])) as Record<TipoReaccion, number>;
const esVotacion = (x: unknown): x is Votacion =>
  esObjeto(x) &&
  typeof x['pregunta'] === 'string' &&
  typeof x['abierta'] === 'boolean' &&
  Array.isArray(x['opciones']);
const esStats = (x: unknown): x is Stats =>
  esObjeto(x) && typeof x['t'] === 'number' && typeof x['clientes'] === 'number' && esObjeto(x['reacciones']);

/** Cada evento está pensado para que aplicarlo dos veces dé el mismo resultado. */
export function reducir(s: EstadoApp, a: Accion): EstadoApp {
  if (a.tipo === 'conexion') return a.estado === s.conexion ? s : { ...s, conexion: a.estado };
  if (a.tipo === 'tick') {
    // El servidor calla cuando nadie reacciona: el reloj local alarga la gráfica con segundos a cero.
    const nuevo: Stats = { t: a.t, clientes: s.historial.at(-1)?.clientes ?? s.clientes, reacciones: segundoVacio() };
    return { ...s, historial: [...s.historial, nuevo].slice(-VENTANA) };
  }

  const d = a.data;
  switch (a.evento) {
    case 'estado': {
      if (!esObjeto(d) || typeof d['clientes'] !== 'number' || !esNumeros(d['totales']) || !Array.isArray(d['historial'])) return s;
      const votacion = esVotacion(d['votacion']) ? d['votacion'] : null;
      const epoca = typeof d['epoca'] === 'number' ? d['epoca'] : null;
      // Otra época = el servidor se reinició y sus ids vuelven a empezar: hay que aceptar los ids nuevos.
      const reinicio = s.epoca !== null && epoca !== null && epoca !== s.epoca;
      return {
        ...s,
        epoca: epoca ?? s.epoca,
        pagina: esPagina(d['pagina']) ? d['pagina'] : s.pagina,
        ultimoMensaje: reinicio ? null : s.ultimoMensaje,
        clientes: d['clientes'],
        votacion,
        totales: d['totales'],
        historial: (d['historial'] as Stats[]).filter(esStats).slice(-VENTANA),
      };
    }
    case 'stats':
      if (!esStats(d)) return s;
      return { ...s, clientes: d.clientes, historial: [...s.historial, d].slice(-VENTANA) };
    case 'mensaje': {
      if (!esObjeto(d) || typeof d['texto'] !== 'string' || a.id === undefined) return s;
      if (s.ultimoMensaje && a.id <= s.ultimoMensaje.id) return s;
      return { ...s, ultimoMensaje: { id: a.id, texto: d['texto'] } };
    }
    case 'pagina':
      if (!esObjeto(d) || !esPagina(d['pagina'])) return s;
      return d['pagina'] === s.pagina ? s : { ...s, pagina: d['pagina'] };
    case 'votos':
      if (!esObjeto(d) || !esNumeros(d['totales'])) return s;
      return { ...s, totales: d['totales'] };
    case 'votacion': {
      if (!esVotacion(d)) return s;
      const misma =
        s.votacion?.pregunta === d.pregunta && s.votacion.opciones.join('\u0000') === d.opciones.join('\u0000');
      return { ...s, votacion: d, totales: misma ? s.totales : d.opciones.map(() => 0) };
    }
    default:
      return s;
  }
}
