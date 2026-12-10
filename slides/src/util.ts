export function q<T extends HTMLElement = HTMLElement>(raiz: ParentNode, selector: string): T {
  const e = raiz.querySelector<T>(selector);
  if (!e) throw new Error(`No existe ${selector}`);
  return e;
}

export const qa = <T extends HTMLElement = HTMLElement>(raiz: ParentNode, selector: string): T[] =>
  Array.from(raiz.querySelectorAll<T>(selector));

export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const aleatorio = (min: number, max: number): number => Math.random() * (max - min) + min;
