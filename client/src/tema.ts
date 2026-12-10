/** `?tema=oscuro` fuerza el tema oscuro: lo usa el deck al incrustar la demo, que debe ir a juego con él. */
export function aplicarTema(search: string, raiz: HTMLElement = document.documentElement): void {
  if (new URLSearchParams(search).get('tema') === 'oscuro') raiz.dataset['tema'] = 'oscuro';
}
