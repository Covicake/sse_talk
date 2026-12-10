import { PAGINAS, type Pagina } from '@sse-talk/shared';

/** Página que muestran todos los clientes. La cambia el presentador. */
export class GestorPagina {
  #indice = 0;

  get actual(): Pagina {
    return PAGINAS[this.#indice] ?? PAGINAS[0];
  }

  ir(pagina: Pagina): void {
    this.#indice = PAGINAS.indexOf(pagina);
  }

  siguiente(): Pagina {
    this.#indice = Math.min(this.#indice + 1, PAGINAS.length - 1);
    return this.actual;
  }

  anterior(): Pagina {
    this.#indice = Math.max(this.#indice - 1, 0);
    return this.actual;
  }

  reiniciar(): void {
    this.#indice = 0;
  }
}
