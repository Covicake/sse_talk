import type { Diapositiva } from '../deck.ts';
import { repetir } from '../animacion.ts';
import { esc, q, qa } from '../util.ts';

// --- reconexión --------------------------------------------------------------
// Cada carril mide 620 px y cada tarjeta 76: queda un margen de 42 px a cada lado.
const tarjeta = (n: number, left: number, extra = '') => `<span class="evento ${extra}" style="left:${left}px;top:170px">${n}</span>`;

export const reconexion: Diapositiva = {
  id: 'reconexion',
  pasos: 3,
  html: `<h2 class="titulo">Reconexión: <span class="amarillo">Last-Event-ID</span></h2>
    <div class="reco">
      <div class="carril srv"><h4>Servidor</h4></div>
      <div class="carril cli"><h4>Cliente</h4></div>
      ${tarjeta(40, 1102)}${tarjeta(41, 1194)}${tarjeta(42, 1286)}
      <span data-paso="1" class="evento pend srv-ev" style="left:42px;top:170px">43</span>
      <span data-paso="1" class="evento pend srv-ev" style="left:134px;top:170px">44</span>
      <span data-paso="1" class="evento pend srv-ev" style="left:226px;top:170px">45</span>
      <div class="zona-corte" data-paso="1"><span class="rayo" data-rayo>⚡</span><span data-ok class="oculto" style="color:var(--ok)">✓</span></div>
      <div class="header-req" data-paso="2"><span class="pildora amarilla mono" style="font-size:26px">Last-Event-ID: 42</span><div style="font-size:56px;margin-top:10px">←</div></div>
      <div class="nota-reco" data-paso="1" data-nota></div>
    </div>
    <p class="nota-pie" data-paso="3">El navegador reconecta solo. <span class="amarillo">Recuperar lo perdido lo implementa tu servidor.</span></p>`,
  alPaso: (s, paso) => {
    for (const e of qa(s, '.srv-ev')) e.classList.toggle('llegado', paso >= 3);
    q(s, '[data-rayo]').classList.toggle('oculto', paso >= 3);
    q(s, '[data-ok]').classList.toggle('oculto', paso < 3);
    q(s, '[data-nota]').textContent = paso >= 3 ? '' : paso === 2 ? 'Al reconectar, el navegador dice dónde se quedó' : 'La señal se corta; el servidor sigue emitiendo';
  },
};

// --- balanza -----------------------------------------------------------------
export const balanza: Diapositiva = {
  id: 'balanza',
  pasos: 3,
  html: `<h2 class="titulo">Medimos <span class="amarillo">con la misma vara</span></h2>
    <div class="balanza">
      <div class="soporte"></div><div class="base"></div>
      <div class="viga" data-viga>
        <div class="plato izq"><div class="pesas">
          <span class="pesa" data-paso="1">Latencia</span><span class="pesa" data-paso="2">Carga</span><span class="pesa" data-paso="3">Complejidad</span>
        </div><div class="bandeja"></div><div class="nombre">SSE</div></div>
        <div class="plato der"><div class="pesas">
          <span class="pesa" data-paso="1">Latencia</span><span class="pesa" data-paso="2">Carga</span><span class="pesa grande" data-paso="3">Complejidad</span>
        </div><div class="bandeja"></div><div class="nombre">WebSockets</div></div>
      </div>
    </div>`,
  alPaso: (s, paso) => q(s, '[data-viga]').style.setProperty('--giro', paso >= 3 ? '6deg' : '0deg'),
};

export const criterio: Diapositiva = {
  id: 'criterio',
  pasos: 2,
  html: `<h2 class="titulo">¿El cliente <span class="amarillo">envía tanto como recibe</span>?</h2>
    <div class="ramas">
      <div class="tarjeta" data-paso="1"><span class="pildora ok">No</span><h3>SSE</h3><p>Y para lo poco que diga el cliente, un POST normal: un comando es una petición, un flujo es una suscripción.</p></div>
      <div class="tarjeta" data-paso="2"><span class="pildora info">Sí</span><h3>WebSockets</h3><p>Tráfico frecuente en los dos sentidos, binario o latencia mínima: juegos, edición colaborativa, audio y vídeo.</p></div>
    </div>`,
};

// --- LLM ---------------------------------------------------------------------
const PALABRAS = 'Server-Sent Events es una forma sencilla de que el servidor empuje datos al navegador por una única petición HTTP que no termina.'.match(/\S+\s*/g) ?? [];

interface ControlLlm {
  detener: () => void;
  cancelado: boolean;
}
const controles = new WeakMap<HTMLElement, ControlLlm>();

export const llm: Diapositiva = {
  id: 'llm',
  pasos: 1,
  html: `<h2 class="titulo">Así llega el texto <span class="amarillo">de un LLM</span></h2>
    <div class="llm">
      <div><div class="burbuja asistente" style="margin-top:0;min-height:340px"><span class="avatar">✦</span><p><span data-salida></span><span class="cursor" data-cursor hidden></span></p></div>
        <p class="estado-cierre oculto" data-cierre>Conexión cerrada → el servidor deja de generar</p></div>
      <div><div class="crudo" data-crudo style="height:380px"></div>
        <div style="margin-top:20px;display:flex;gap:14px;flex-wrap:wrap"><span class="pildora contorno">POST + fetch</span><span class="pildora contorno">EventSource solo hace GET</span><span class="pildora contorno">AbortController = «parar»</span></div></div>
    </div>`,
  entrar: (s) => {
    const salida = q(s, '[data-salida]');
    const crudo = q(s, '[data-crudo]');
    const cursor = q(s, '[data-cursor]');
    const cierre = q(s, '[data-cierre]');
    const control: ControlLlm = { detener: () => {}, cancelado: false };
    controles.set(s, control);

    // Un flujo de `palabras` palabras: se ejecuta una vez y termina.
    const flujo = (palabras: number, alTerminar: () => void) => {
      control.detener();
      salida.textContent = '';
      crudo.innerHTML = '';
      cursor.hidden = false;
      let i = 0;
      control.detener = repetir(() => {
        const p = PALABRAS[i++] ?? '';
        salida.textContent += p;
        const l = document.createElement('div');
        l.className = 'nueva';
        l.innerHTML = `<span class="ev">event:</span> content_block_delta<br />data: {"text":"${esc(p.trim())}"}`;
        crudo.appendChild(l);
        while (crudo.children.length > 7) crudo.firstElementChild?.remove();
      }, 320, Math.min(palabras, PALABRAS.length), () => {
        cursor.hidden = true;
        alTerminar();
      });
    };
    (control as ControlLlm & { flujo?: typeof flujo }).flujo = flujo;
    cierre.classList.add('oculto');
    flujo(PALABRAS.length, () => {});
    return () => control.detener();
  },
  // El paso 1 es «parar»: se vuelve a lanzar el flujo y se corta a mitad.
  alPaso: (s, paso) => {
    const control = controles.get(s) as (ControlLlm & { flujo?: (n: number, fin: () => void) => void }) | undefined;
    if (!control?.flujo || paso < 1 || control.cancelado) return;
    control.cancelado = true;
    control.flujo(8, () => q(s, '[data-cierre]').classList.remove('oculto'));
  },
};

// --- límites -----------------------------------------------------------------
const celda = (icono: string, titulo: string, texto: string) =>
  `<div class="tarjeta"><div class="icono-g">${icono}</div><h3>${titulo}</h3><p>${texto}</p></div>`;

export const limites: Diapositiva = {
  id: 'limites',
  pasos: 2,
  html: `<h2 class="titulo mediano">Antes de producción: <span class="amarillo">lo que hay que vigilar</span></h2>
    <p class="sub" style="margin-top:12px">Ninguna es motivo para evitarlo; conviene conocerlas.</p>
    <div class="grupos">
      <div class="grupo" data-paso="1">
        <div class="grupo-titulo"><span class="pildora amarilla">El protocolo y el navegador</span></div>
        <div class="mosaico c4 dentro">
          ${celda('🔒', 'Solo GET, sin cabeceras', 'Autenticación por cookie. Un token en la URL acaba en los logs.')}
          ${celda('6️⃣', 'Seis conexiones', 'Por origen en HTTP/1.1, compartidas entre pestañas. HTTP/2 lo evita.')}
          ${celda('🔤', 'Solo texto', 'UTF-8. Para binario, base64, o WebSockets.')}
          ${celda('🚫', 'Un error no reintenta', 'Un 502 o 503 en un despliegue cierra EventSource: reabre tú.')}
        </div>
      </div>
      <div class="grupo" data-paso="2">
        <div class="grupo-titulo"><span class="pildora info">Operarlo en producción</span></div>
        <div class="mosaico c4 dentro">
          ${celda('🚰', 'Buffering', 'Un proxy o la compresión que acumulan: los eventos llegan de golpe.')}
          ${celda('💓', 'Latidos', 'Un comentario cada 15 a 30 s para que ningún balanceador corte.')}
          ${celda('🧩', 'Varias réplicas', 'Pub/sub entre instancias y replay sobre un log compartido.')}
          ${celda('🐌', 'Clientes lentos', 'Buffer acotado por cliente; si se pasa, se corta esa conexión.')}
        </div>
      </div>
    </div>`,
};
