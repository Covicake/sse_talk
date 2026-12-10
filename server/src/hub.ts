import type { Estado } from '@sse-talk/shared';
import type { BufferReplay } from './buffer.ts';
import { formatearComentario, formatearEvento, formatearRetry } from './sse.ts';

/** Subconjunto de ServerResponse que necesita el Hub (facilita los tests). */
export interface Conexion {
  write(chunk: string): boolean;
  end(): void;
  on(evento: 'close', cb: () => void): unknown;
  readonly writableLength: number;
}

export type ResultadoConexion = 'ok' | 'lleno' | 'bloqueado';

type Entrada = { conn: Conexion; ip: string };

const RETRY_POR_DEFECTO_MS = 3000;

export class Hub {
  #entradas = new Set<Entrada>();
  #bloqueadoHasta = 0;
  #buffer: BufferReplay;
  #maxConexiones: number;
  #maxPorIp: number;
  #maxEscrituraPendiente: number;
  #ahora: () => number;

  constructor(o: {
    buffer: BufferReplay;
    maxConexiones: number;
    maxPorIp: number;
    maxEscrituraPendiente?: number;
    ahora?: () => number;
  }) {
    this.#buffer = o.buffer;
    this.#maxConexiones = o.maxConexiones;
    this.#maxPorIp = o.maxPorIp;
    this.#maxEscrituraPendiente = o.maxEscrituraPendiente ?? 1_000_000;
    this.#ahora = o.ahora ?? Date.now;
  }

  get numClientes(): number {
    return this.#entradas.size;
  }

  conectar(
    conn: Conexion,
    ctx: { ip: string; lastEventId?: number | undefined; estado: () => Estado },
  ): ResultadoConexion {
    if (this.#ahora() < this.#bloqueadoHasta) return 'bloqueado';
    if (this.#entradas.size >= this.#maxConexiones) return 'lleno';
    let mismaIp = 0;
    for (const e of this.#entradas) if (e.ip === ctx.ip) mismaIp++;
    if (mismaIp >= this.#maxPorIp) return 'lleno';

    // Alta, retry, replay y estado en el mismo paso síncrono: sin await entre medias no se puede
    // colar un evento en vivo entre el replay y la suscripción. El alta va primero para que el
    // estado inicial ya cuente a este cliente.
    const entrada = { conn, ip: ctx.ip };
    this.#entradas.add(entrada);
    conn.on('close', () => this.#entradas.delete(entrada));
    try {
      conn.write(formatearRetry(RETRY_POR_DEFECTO_MS));
      if (ctx.lastEventId !== undefined) {
        for (const r of this.#buffer.desde(ctx.lastEventId)) conn.write(r.texto);
      }
      conn.write(formatearEvento({ evento: 'estado', data: ctx.estado() }));
    } catch {
      this.#descartar(entrada);
    }
    return 'ok';
  }

  difundirRegistro(evento: string, data: unknown): number {
    const registro = this.#buffer.anadir(evento, data);
    this.#escribir(registro.texto);
    return registro.id;
  }

  difundirEstado(evento: string, data: unknown): void {
    this.#escribir(formatearEvento({ evento, data }));
  }

  latido(): void {
    this.#escribir(formatearComentario('ping'));
  }

  cortar(o: { retryMs: number; modo: 'cerrar' | '503'; duracionMs: number }): void {
    if (o.modo === '503') this.#bloqueadoHasta = this.#ahora() + o.duracionMs;
    const retry = formatearRetry(o.retryMs);
    for (const e of this.#entradas) {
      try {
        e.conn.write(retry);
      } catch {
        // la conexión ya estaba rota; se cierra igualmente
      }
      this.#terminar(e);
    }
    this.#entradas.clear();
  }

  reiniciar(estado: Estado): void {
    this.#buffer.vaciar();
    this.difundirEstado('estado', estado);
  }

  #escribir(texto: string): void {
    for (const e of [...this.#entradas]) {
      try {
        if (e.conn.writableLength > this.#maxEscrituraPendiente) {
          this.#descartar(e);
          continue;
        }
        e.conn.write(texto);
      } catch {
        this.#descartar(e);
      }
    }
  }

  #descartar(e: Entrada): void {
    this.#entradas.delete(e);
    this.#terminar(e);
  }

  #terminar(e: Entrada): void {
    try {
      e.conn.end();
    } catch {
      // nada más que hacer con una conexión ya rota
    }
  }
}
