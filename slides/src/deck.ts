import { aHash, anterior, desdeHash, irA, siguiente, type Pos } from './nav.ts';

export interface Diapositiva {
  id: string;
  /** Número de pasos que se revelan con [data-paso="1"] … [data-paso="N"]. */
  pasos?: number;
  html: string;
  /** Se llama al entrar en la diapositiva; puede devolver una función que limpia temporizadores. */
  entrar?: (seccion: HTMLElement) => void | (() => void);
  /** Se llama cada vez que cambia el paso (también al entrar, con el paso inicial). */
  alPaso?: (seccion: HTMLElement, paso: number) => void;
}

const ANCHO = 1920;
const ALTO = 1080;

export function aplicarPaso(seccion: HTMLElement, paso: number): void {
  for (const el of seccion.querySelectorAll<HTMLElement>('[data-paso]')) {
    el.classList.toggle('visible', Number(el.dataset['paso']) <= paso);
  }
}

export function montarDeck(raiz: HTMLElement, diapositivas: Diapositiva[]): { destruir(): void } {
  const pasos = diapositivas.map((d) => d.pasos ?? 0);
  raiz.innerHTML =
    `<div class="lienzo">${diapositivas.map((d) => `<section class="diapositiva" data-id="${d.id}">${d.html}</section>`).join('')}</div>` +
    '<div class="progreso"><span></span></div><div class="contador"></div>';
  const lienzo = raiz.querySelector<HTMLElement>('.lienzo') as HTMLElement;
  const secciones = Array.from(raiz.querySelectorAll<HTMLElement>('.diapositiva'));
  const barra = raiz.querySelector<HTMLElement>('.progreso span') as HTMLElement;
  const contador = raiz.querySelector<HTMLElement>('.contador') as HTMLElement;

  let pos: Pos = desdeHash(location.hash, pasos);
  let activa = -1;
  let limpiar: void | (() => void);

  const pintar = () => {
    const seccion = secciones[pos.slide] as HTMLElement;
    if (pos.slide !== activa) {
      if (typeof limpiar === 'function') limpiar();
      secciones.forEach((s, i) => s.classList.toggle('activa', i === pos.slide));
      activa = pos.slide;
      limpiar = diapositivas[pos.slide]?.entrar?.(seccion);
    }
    aplicarPaso(seccion, pos.paso);
    diapositivas[pos.slide]?.alPaso?.(seccion, pos.paso);
    barra.style.width = `${((pos.slide + 1) / diapositivas.length) * 100}%`;
    contador.textContent = `${pos.slide + 1} / ${diapositivas.length}`;
    history.replaceState(null, '', aHash(pos));
  };
  const mover = (nueva: Pos) => {
    pos = nueva;
    pintar();
  };

  const escalar = () => {
    lienzo.style.setProperty('--escala', String(Math.min(window.innerWidth / ANCHO, window.innerHeight / ALTO)));
  };
  const tecla = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowRight': case 'PageDown': case ' ': case 'Enter':
        e.preventDefault(); return mover(siguiente(pos, pasos));
      case 'ArrowLeft': case 'PageUp': case 'Backspace':
        e.preventDefault(); return mover(anterior(pos, pasos));
      case 'Home': return mover(irA(0, pasos));
      case 'End': return mover(irA(pasos.length - 1, pasos));
      case 'f': case 'F':
        return void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
    }
  };
  const alHash = () => mover(desdeHash(location.hash, pasos));

  window.addEventListener('resize', escalar);
  window.addEventListener('keydown', tecla);
  window.addEventListener('hashchange', alHash);
  escalar();
  pintar();

  return {
    destruir() {
      window.removeEventListener('resize', escalar);
      window.removeEventListener('keydown', tecla);
      window.removeEventListener('hashchange', alHash);
      if (typeof limpiar === 'function') limpiar();
    },
  };
}
