import type { Votacion } from '@sse-talk/shared';

export class GestorVotacion {
  #votacion: Votacion | null = null;
  #totales: number[] = [];
  #votantes = new Set<string>();

  abrir(pregunta: string, opciones: string[]): void {
    this.#votacion = { pregunta, opciones: [...opciones], abierta: true };
    this.#totales = opciones.map(() => 0);
    this.#votantes.clear();
  }

  cerrar(): void {
    if (this.#votacion) this.#votacion = { ...this.#votacion, abierta: false };
  }

  votar(clienteId: string, opcion: number): 'ok' | 'cerrada' | 'duplicado' | 'invalida' {
    const v = this.#votacion;
    if (!v || !v.abierta) return 'cerrada';
    if (!Number.isInteger(opcion) || opcion < 0 || opcion >= v.opciones.length) return 'invalida';
    if (this.#votantes.has(clienteId)) return 'duplicado';
    this.#votantes.add(clienteId);
    this.#totales[opcion] = (this.#totales[opcion] ?? 0) + 1;
    return 'ok';
  }

  reiniciar(): void {
    this.#votacion = null;
    this.#totales = [];
    this.#votantes.clear();
  }

  get actual(): Votacion | null {
    return this.#votacion && { ...this.#votacion, opciones: [...this.#votacion.opciones] };
  }

  get totales(): number[] {
    return [...this.#totales];
  }
}
