import type { Diapositiva } from '../deck.ts';
import { aleatorio, q } from '../util.ts';
import { escribir, repetir } from '../animacion.ts';

const RESPUESTA =
  'Server-Sent Events es una forma sencilla de que el servidor empuje datos al navegador usando una única petición HTTP que no termina. ' +
  'Cada trozo de texto llega como un evento y, si la conexión se corta, el navegador vuelve a conectar solo.';

export const portada: Diapositiva = {
  id: 'portada',
  html: `<div class="portada">
    <span class="pildora amarilla">Server-Sent Events</span>
    <h1 class="titulo gigante" style="margin-top:44px">Cuando el servidor tiene algo que <span class="amarillo">decir</span></h1>
    <p class="sub" data-escribir></p>
  </div>`,
  entrar: (s) => escribir(q(s, '[data-escribir]'), 'Una petición HTTP que no termina.', 170),
};

export const pregunta: Diapositiva = {
  id: 'pregunta',
  pasos: 1,
  html: `<div class="chat">
      <div class="burbuja usuario">Explícame qué son los Server-Sent Events</div>
      <div class="burbuja asistente"><span class="avatar">✦</span><p><span data-salida></span><span class="cursor" hidden></span></p></div>
    </div>
    <h2 class="titulo pregunta-grande" data-paso="1">¿Cómo llega esto <span class="amarillo">a tu pantalla</span>?</h2>`,
  // Se escribe una sola vez; al terminar desaparece el cursor.
  entrar: (s) => {
    const cursor = q(s, '.cursor');
    cursor.hidden = false;
    return escribir(q(s, '[data-salida]'), RESPUESTA, 105, () => (cursor.hidden = true));
  },
};

export const http: Diapositiva = {
  id: 'http',
  html: `<h2 class="titulo">¿Cómo funciona <span class="amarillo">HTTP</span>?</h2>
    <div class="escena http">
      <div class="caja izq">Cliente<small>navegador</small></div>
      <div class="caja der">Servidor<small>tu API</small></div>
      <div class="tuberia"></div>
      <span class="paquete azul ida">GET /datos</span>
      <span class="paquete verde vuelta">200 OK</span>
      <span class="paquete intento">¡dato nuevo!</span>
      <span class="equis">✕</span>
      <div class="etiqueta-escena">conexión cerrada: el servidor no puede hablar primero</div>
    </div>`,
};

const CAMPANA =
  '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 01-3.4 0"/></svg>';

/** Curva suave por los puntos usando los puntos medios como extremos de cada tramo cuadrático. */
function curva(puntos: Array<[number, number]>): string {
  const [p0, ...resto] = puntos;
  if (!p0) return '';
  let d = `M${p0[0]},${p0[1]}`;
  resto.forEach((p, i) => {
    const sig = resto[i + 1];
    d += sig ? ` Q${p[0]},${p[1]} ${(p[0] + sig[0]) / 2},${(p[1] + sig[1]) / 2}` : ` T${p[0]},${p[1]}`;
  });
  return d;
}

const RUTAS = ['/pedidos', '/usuarios/42', '/pagos', '/stock', '/carrito'];

interface EstadoEjemplos {
  iniciados: Set<number>;
  limpiezas: Array<() => void>;
  valores: number[];
}
let est: EstadoEjemplos = { iniciados: new Set(), limpiezas: [], valores: [] };

function pintarMetricas(s: HTMLElement, valores: number[]): void {
  const pts = valores.map((v, i): [number, number] => [(i / (valores.length - 1)) * 400, 160 - v]);
  const d = curva(pts);
  q(s, '[data-linea]').setAttribute('d', d);
  q(s, '[data-area]').setAttribute('d', `${d} L400,160 L0,160 Z`);
}

/** Arranca la animación de una tarjeta, que se ejecuta una sola vez y termina. */
function iniciarTarjeta(s: HTMLElement, k: number, mio: EstadoEjemplos): void {
  q(s, `[data-paso="${k}"]`).classList.add('corre'); // las de CSS (campana, progreso, pago) arrancan con esta clase
  if (k === 2) {
    mio.limpiezas.push(
      repetir(() => {
        mio.valores.shift();
        mio.valores.push(Math.max(20, Math.min(140, (mio.valores.at(-1) ?? 80) + aleatorio(-35, 35))));
        pintarMetricas(s, mio.valores);
      }, 600, 16),
    );
  }
  if (k === 5) {
    const consola = q(s, '[data-logs]');
    mio.limpiezas.push(
      repetir(() => {
        const l = document.createElement('div');
        l.className = 'nueva';
        l.innerHTML = `<b>200</b> GET ${RUTAS[Math.floor(Math.random() * RUTAS.length)]} ${Math.round(aleatorio(3, 60))}ms`;
        consola.appendChild(l);
        while (consola.children.length > 5) consola.firstElementChild?.remove();
      }, 600, 10),
    );
  }
  if (k === 6) {
    mio.limpiezas.push(escribir(q(s, '[data-ia]'), 'Los eventos llegan palabra a palabra mientras el modelo sigue generando…', 170));
  }
}

export const ejemplos: Diapositiva = {
  id: 'ejemplos',
  pasos: 6,
  html: `<h2 class="titulo mediano">El dato nace en el servidor<br /><span class="amarillo">y el cliente no sabe cuándo</span></h2>
    <div class="rejilla-ejemplos">
      <div class="tarjeta ejemplo" data-paso="1"><h3>Una notificación</h3><div class="visual"><div class="campana">${CAMPANA}<span class="badge">1</span></div></div></div>
      <div class="tarjeta ejemplo" data-paso="2"><h3>Un panel de métricas</h3><div class="visual"><svg class="spark" viewBox="0 0 400 160" preserveAspectRatio="none"><path class="area" data-area /><path data-linea /></svg></div></div>
      <div class="tarjeta ejemplo" data-paso="3"><h3>Un export largo</h3><div class="visual"><div class="barra-progreso"><span></span></div></div></div>
      <div class="tarjeta ejemplo" data-paso="4"><h3>El pago de un tercero</h3><div class="visual"><div class="pago"><span class="pildora contorno a">Pendiente</span><span class="pildora ok b">Pagado ✓</span></div></div></div>
      <div class="tarjeta ejemplo" data-paso="5"><h3>Una consola de logs</h3><div class="visual"><div class="consola" data-logs></div></div></div>
      <div class="tarjeta ejemplo" data-paso="6"><h3>Una respuesta de IA</h3><div class="visual"><div class="burbuja-mini" data-ia></div></div></div>
    </div>`,
  entrar: (s) => {
    // Al entrar todo vuelve a su estado inicial; nada se mueve hasta que su tarjeta sea visible.
    const mio: EstadoEjemplos = { iniciados: new Set(), limpiezas: [], valores: Array.from({ length: 24 }, () => aleatorio(40, 120)) };
    est = mio;
    s.querySelectorAll('.corre').forEach((e) => e.classList.remove('corre'));
    q(s, '[data-logs]').innerHTML = '';
    q(s, '[data-ia]').textContent = '';
    pintarMetricas(s, mio.valores);
    return () => mio.limpiezas.forEach((l) => l());
  },
  alPaso: (s, paso) => {
    for (let k = 1; k <= 6; k++) {
      if (paso >= k && !est.iniciados.has(k)) {
        est.iniciados.add(k);
        iniciarTarjeta(s, k, est);
      }
    }
  },
};

export const ejes: Diapositiva = {
  id: 'ejes',
  pasos: 3,
  html: `<h2 class="titulo">Tres preguntas para <span class="amarillo">comparar</span></h2>
    <div class="tres-columnas">
      <div class="eje" data-paso="1"><div class="icono">⏱</div><h3>Latencia</h3><p>¿Cuánto tarda el cliente en enterarse?</p></div>
      <div class="eje" data-paso="2"><div class="icono">⚙</div><h3>Carga</h3><p>¿Cuántos recursos gastamos en mantenerlo informado?</p></div>
      <div class="eje" data-paso="3"><div class="icono">{ }</div><h3>Complejidad</h3><p>¿Cuánto código escribimos y mantenemos nosotros?</p></div>
    </div>`,
};
