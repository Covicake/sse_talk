/** Límite de peticiones por segundo y por clave (ventana fija de un segundo). */
export class LimiteTasa {
  #max: number;
  #ahora: () => number;
  #ventanas = new Map<string, { inicio: number; n: number }>();

  constructor(maxPorSegundo: number, ahora: () => number = Date.now) {
    this.#max = maxPorSegundo;
    this.#ahora = ahora;
  }

  permitir(clave: string): boolean {
    const t = this.#ahora();
    if (this.#ventanas.size > 5000) this.#podar(t);
    const v = this.#ventanas.get(clave);
    if (!v || t - v.inicio >= 1000) {
      this.#ventanas.set(clave, { inicio: t, n: 1 });
      return true;
    }
    if (v.n >= this.#max) return false;
    v.n++;
    return true;
  }

  #podar(t: number): void {
    for (const [clave, v] of this.#ventanas) if (t - v.inicio >= 1000) this.#ventanas.delete(clave);
  }
}
