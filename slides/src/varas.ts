import { esc } from './util.ts';

/** Cómo sale una alternativa en una vara: bien (verde), regular (ámbar) o mal (rojo). */
export type Nivel = 'bien' | 'medio' | 'mal';

export interface Medida {
  nivel: Nivel;
  /** Una palabra: «Baja», «Alta»… */
  valor: string;
  /** Una frase que lo justifica. */
  texto: string;
}

// Las mismas tres varas, y en el mismo orden, que la diapositiva «ejes».
const VARAS = ['Latencia', 'Carga', 'Complejidad'] as const;

/** La ficha de una alternativa: una tarjeta por vara, cada una con su paso (1 a 3). */
export function fichaVaras(latencia: Medida, carga: Medida, complejidad: Medida): string {
  const tarjetas = [latencia, carga, complejidad].map(
    (m, i) =>
      `<div class="vara ${m.nivel}" data-paso="${i + 1}"><h3>${VARAS[i]}</h3><strong class="valor">${esc(m.valor)}</strong><p>${esc(m.texto)}</p></div>`,
  );
  return `<div class="varas">${tarjetas.join('')}</div>`;
}
