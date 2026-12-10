import type { Diapositiva } from '../deck.ts';
import { urlDemo } from '../demo.ts';
import { q } from '../util.ts';
import { QR_SVG } from './qr.ts';

export const demo: Diapositiva = {
  id: 'demo',
  html: `<div class="demo-qr">
      <div class="qr">${QR_SVG}</div>
      <div>
        <h2 class="titulo gigante" style="font-size:150px">Ahora<br /><span class="amarillo">vosotros</span></h2>
        <p style="margin-top:44px"><span class="pildora amarilla" style="font-size:48px;padding:22px 48px">sse.covicake.com/#demo</span></p>
        <p class="sub">Abridlo en otra pestaña</p>
      </div>
    </div>`,
};

/** La demo en directo: la misma página que ven los asistentes, dentro de la diapositiva. Solo se conecta al entrar. */
export const demoVivo: Diapositiva = {
  id: 'demo-vivo',
  html: '<iframe class="marco-demo" title="Demo en directo"></iframe>',
  entrar: (s) => {
    const marco = q<HTMLIFrameElement>(s, 'iframe');
    marco.src = `${urlDemo(location.protocol)}?tema=oscuro`; // a juego con el deck
    return () => {
      marco.src = 'about:blank'; // al salir se cierra su conexión SSE
    };
  },
};

export const cierre: Diapositiva = {
  id: 'cierre',
  pasos: 4,
  html: `<h2 class="titulo">Tres ideas</h2>
    <div class="ideas">
      <div class="idea" data-paso="1"><span class="n">1</span><span>SSE es HTTP: una respuesta que no termina y cuatro campos de texto</span></div>
      <div class="idea" data-paso="2"><span class="n">2</span><span>El navegador reconecta solo; <span class="amarillo">recuperar lo perdido lo implementa tu servidor</span></span></div>
      <div class="idea" data-paso="3"><span class="n">3</span><span>Si el cliente no habla tanto como escucha, <span class="amarillo">empieza por SSE</span></span></div>
    </div>
    <p style="margin-top:56px" data-paso="4"><span class="pildora amarilla" style="font-size:56px;padding:20px 56px">¿Preguntas?</span></p>`,
};
