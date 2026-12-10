/** Escribe el texto palabra a palabra (el efecto de un LLM). Devuelve una función que lo cancela. */
export function escribir(el: HTMLElement, texto: string, msPorPalabra: number, alTerminar?: () => void): () => void {
  const palabras = texto.match(/\S+\s*/g) ?? [];
  el.textContent = '';
  let i = 0;
  const id = setInterval(() => {
    if (i < palabras.length) {
      el.textContent += palabras[i++] as string;
      if (i < palabras.length) return;
    }
    clearInterval(id);
    alTerminar?.();
  }, msPorPalabra);
  return () => clearInterval(id);
}

/** setInterval con su limpieza. */
export function cada(fn: () => void, ms: number): () => void {
  const id = setInterval(fn, ms);
  return () => clearInterval(id);
}

/** setTimeout con su limpieza. */
export function tras(fn: () => void, ms: number): () => void {
  const id = setTimeout(fn, ms);
  return () => clearTimeout(id);
}

/** Junta varias limpiezas en una. */
export const juntar = (...limpiezas: Array<() => void>): (() => void) => () => limpiezas.forEach((l) => l());

/**
 * Lanza un «paquete» (una píldora con texto) entre dos puntos de un contenedor. Las coordenadas son el
 * centro del paquete, así que el texto largo no se sale de la caja. Se queda quieto y visible un instante
 * al principio y al final para poder leerlo.
 */
export function volar(
  contenedor: HTMLElement,
  texto: string,
  desde: { x: number; y: number },
  hasta: { x: number; y: number },
  ms: number,
  clase = '',
): void {
  const p = document.createElement('span');
  p.className = `paquete ${clase}`.trim();
  p.textContent = texto;
  contenedor.appendChild(p);
  const m = p.offsetWidth / 2;
  const a = p.animate(
    [
      { transform: `translate(${desde.x - m}px, ${desde.y}px)`, opacity: 0 },
      { transform: `translate(${desde.x - m}px, ${desde.y}px)`, opacity: 1, offset: 0.1 },
      { transform: `translate(${hasta.x - m}px, ${hasta.y}px)`, opacity: 1, offset: 0.9 },
      { transform: `translate(${hasta.x - m}px, ${hasta.y}px)`, opacity: 0 },
    ],
    { duration: ms, easing: 'ease-in-out', fill: 'forwards' },
  );
  a.onfinish = () => p.remove();
}

/** Ejecuta `fn` un número fijo de veces y se detiene; `alTerminar` se llama tras la última. */
export function repetir(fn: () => void, ms: number, veces: number, alTerminar?: () => void): () => void {
  let n = 0;
  const id = setInterval(() => {
    fn();
    if (++n >= veces) {
      clearInterval(id);
      alTerminar?.();
    }
  }, ms);
  return () => clearInterval(id);
}

/** Programa pasos en el tiempo; `parar()` cancela los que falten. Para guiones de varias etapas. */
export function crearSecuencia() {
  const ids = new Set<ReturnType<typeof setTimeout>>();
  return {
    tras(fn: () => void, ms: number): void {
      const id = setTimeout(() => {
        ids.delete(id);
        fn();
      }, ms);
      ids.add(id);
    },
    parar(): void {
      ids.forEach(clearTimeout);
      ids.clear();
    },
  };
}
