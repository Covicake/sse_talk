import { TIPOS_REACCION, type Stats, type TipoReaccion } from '@sse-talk/shared';

const cubo = (): Record<TipoReaccion, number> =>
  Object.fromEntries(TIPOS_REACCION.map((t) => [t, 0])) as Record<TipoReaccion, number>;

/** Agrupa las reacciones por segundo y conserva una ventana de historial. */
export class Agregador {
  #actual = cubo();
  #historial: Stats[] = [];
  #ventana: number;

  constructor(ventana = 60) {
    this.#ventana = ventana;
  }

  registrar(tipo: TipoReaccion): void {
    this.#actual[tipo]++;
  }

  cerrarSegundo(t: number, clientes: number): Stats {
    const stats: Stats = { t, reacciones: this.#actual, clientes };
    this.#actual = cubo();
    this.#historial.push(stats);
    if (this.#historial.length > this.#ventana) this.#historial.shift();
    return stats;
  }

  reiniciar(): void {
    this.#actual = cubo();
    this.#historial = [];
  }

  get historial(): Stats[] {
    return [...this.#historial];
  }
}
