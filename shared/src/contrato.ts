export const TIPOS_REACCION = ['aplauso', 'corazon', 'mente', 'risa'] as const;
export type TipoReaccion = (typeof TIPOS_REACCION)[number];

/** Páginas (slides) de la demo, en el orden en que las recorre el presentador. */
export const PAGINAS = ['entrada', 'difusion', 'actividad', 'votacion', 'corte', 'texto'] as const;
export type Pagina = (typeof PAGINAS)[number];

export type Votacion = { pregunta: string; opciones: string[]; abierta: boolean };

export type Stats = {
  t: number;
  reacciones: Record<TipoReaccion, number>;
  clientes: number;
};

export type Estado = {
  clientes: number;
  votacion: Votacion | null;
  totales: number[];
  historial: Stats[];
  /** Identifica el proceso del servidor: si cambia, el servidor se ha reiniciado y sus ids vuelven a empezar. */
  epoca: number;
  /** Página que debe mostrar todo el mundo; la cambia el presentador. */
  pagina: Pagina;
};

/** Eventos con `id`: se guardan en el buffer y se reenvían con Last-Event-ID. */
export const EVENTOS_REGISTRO = ['mensaje', 'votacion', 'votos', 'pagina'] as const;
/** Eventos sin `id`: describen el estado actual y no se reenvían. */
export const EVENTOS_ESTADO = ['estado', 'stats'] as const;
