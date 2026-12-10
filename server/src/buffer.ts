import { formatearEvento } from './sse.ts';

export type Registro = { id: number; texto: string };

/** Buffer acotado de eventos de registro ya formateados, para el replay con Last-Event-ID. */
export class BufferReplay {
  #items: Registro[] = [];
  #ultimo = 0;
  #capacidad: number;

  constructor(capacidad = 500) {
    this.#capacidad = capacidad;
  }

  anadir(evento: string, data: unknown): Registro {
    const id = ++this.#ultimo;
    const registro = { id, texto: formatearEvento({ evento, data, id }) };
    this.#items.push(registro);
    if (this.#items.length > this.#capacidad) this.#items.shift();
    return registro;
  }

  desde(id: number): Registro[] {
    return this.#items.filter((r) => r.id > id);
  }

  /** Vacía el buffer; el contador de ids no retrocede. */
  vaciar(): void {
    this.#items = [];
  }

  get ultimoId(): number {
    return this.#ultimo;
  }
}
