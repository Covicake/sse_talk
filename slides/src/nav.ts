/** Posición en el deck: diapositiva y paso dentro de ella (0 = todavía no se ha revelado nada). */
export type Pos = { slide: number; paso: number };

export function siguiente(p: Pos, pasos: readonly number[]): Pos {
  if (p.paso < (pasos[p.slide] ?? 0)) return { slide: p.slide, paso: p.paso + 1 };
  if (p.slide < pasos.length - 1) return { slide: p.slide + 1, paso: 0 };
  return p;
}

/** Al retroceder de diapositiva se llega con todos sus pasos ya revelados. */
export function anterior(p: Pos, pasos: readonly number[]): Pos {
  if (p.paso > 0) return { slide: p.slide, paso: p.paso - 1 };
  if (p.slide > 0) return { slide: p.slide - 1, paso: pasos[p.slide - 1] ?? 0 };
  return p;
}

export function irA(slide: number, pasos: readonly number[]): Pos {
  return { slide: Math.min(Math.max(slide, 0), pasos.length - 1), paso: 0 };
}

export const aHash = (p: Pos): string => (p.paso > 0 ? `#${p.slide + 1}.${p.paso}` : `#${p.slide + 1}`);

export function desdeHash(hash: string, pasos: readonly number[]): Pos {
  const m = /^#(\d+)(?:\.(\d+))?$/.exec(hash);
  if (!m) return { slide: 0, paso: 0 };
  const slide = Math.min(Math.max(Number(m[1]) - 1, 0), pasos.length - 1);
  return { slide, paso: Math.min(Number(m[2] ?? 0), pasos[slide] ?? 0) };
}

/** El QR apunta a `#demo`: ese enlace enseña solo la demo, a pantalla completa. */
export const esModoAsistente = (hash: string): boolean => hash === '#demo';
