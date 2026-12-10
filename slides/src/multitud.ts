import { crearSecuencia, volar } from './animacion.ts';
import { q, qa } from './util.ts';

/** Una escena con varios clientes frente a un único servidor: lo que hace una técnica cuando son muchos. */
export const CLIENTES = 6;
const PASO_Y = 72;
const DESDE_X = 260; // centro de un paquete al salir del cliente
const HASTA_X = 1270; // y al llegar al servidor
const yDe = (i: number) => 10 + i * PASO_Y;

export function escenaMultitud(etiquetaCuenta: string, pie: string): string {
  const clientes = Array.from({ length: CLIENTES }, (_, i) => `<div class="cli-mini" style="top:${4 + i * PASO_Y}px">Cliente ${i + 1}</div><div class="hilo" data-hilo="${i}" style="top:${30 + i * PASO_Y}px"></div>`).join('');
  return `<div class="escena oculto" data-multitud>
      ${clientes}
      <div class="srv-multi" data-servidor><h3>Servidor</h3><small data-estado-srv>libre</small>
        <div class="cuenta"><strong data-cuenta>0</strong><span>${etiquetaCuenta}</span></div>
        <div class="medidor"><span data-medidor></span></div></div>
      <div class="etiqueta-escena" style="top:420px">${pie}</div>
    </div>`;
}

const est = new WeakMap<HTMLElement, { solo: () => void; multi: () => void; activa: boolean }>();

/** Registra la limpieza de la escena de un cliente; devuelve la limpieza total de la diapositiva. */
export function registrarSolo(s: HTMLElement, limpiarSolo: () => void): () => void {
  const e = { solo: limpiarSolo, multi: () => {}, activa: false };
  est.set(s, e);
  return () => {
    e.solo();
    e.multi();
  };
}

/** Con la vara «Carga» (paso 2) se sustituye la escena de un cliente por la de muchos; antes de ella se vuelve. */
export const PASO_CARGA = 2;

export function conmutar(s: HTMLElement, paso: number, iniciar: (s: HTMLElement) => () => void): void {
  const e = est.get(s);
  if (!e) return;
  const quiere = paso >= PASO_CARGA;
  if (quiere === e.activa) return;
  e.activa = quiere;
  for (const el of qa(s, '[data-solo]')) el.classList.toggle('oculto', quiere);
  q(s, '[data-multitud]').classList.toggle('oculto', !quiere);
  e.multi();
  e.multi = () => {};
  for (const p of qa(s, '.paquete')) p.remove();
  if (quiere) {
    e.solo();
    e.solo = () => {};
    e.multi = iniciar(s);
  }
}

type Estado = 'libre' | 'ocupado' | 'saturado';
function pintar(s: HTMLElement, estado: Estado, cuenta: number, carga: number): void {
  const srv = q(s, '[data-servidor]');
  srv.classList.toggle('ocupado', estado === 'ocupado');
  srv.classList.toggle('saturado', estado === 'saturado');
  q(s, '[data-estado-srv]').textContent = estado;
  q(s, '[data-cuenta]').textContent = String(cuenta);
  q(s, '[data-medidor]').style.width = `${Math.round(carga * 100)}%`;
}

/** Polling: cada cliente pregunta cada segundo. Las peticiones se acumulan hasta saturar. */
export function multitudPolling(s: HTMLElement): () => void {
  const escena = q(s, '[data-multitud]');
  const seq = crearSecuencia();
  const RONDAS = 8;
  const VIAJE = 800;
  const UMBRAL = 36;
  let total = 0;
  pintar(s, 'libre', 0, 0);
  for (let r = 0; r < RONDAS; r++) {
    for (let i = 0; i < CLIENTES; i++) {
      const t = 400 + r * 1000 + i * 150;
      seq.tras(() => volar(escena, '¿ya?', { x: DESDE_X, y: yDe(i) }, { x: HASTA_X, y: yDe(i) }, VIAJE, 'azul mini'), t);
      seq.tras(() => {
        total++;
        const carga = Math.min(1, total / UMBRAL);
        pintar(s, carga >= 1 ? 'saturado' : total > UMBRAL / 3 ? 'ocupado' : 'libre', total, carga);
      }, t + VIAJE);
    }
  }
  return seq.parar;
}

/** Long polling: cada cliente deja una petición colgada; el servidor las mantiene todas abiertas. */
export function multitudLargo(s: HTMLElement): () => void {
  const escena = q(s, '[data-multitud]');
  const seq = crearSecuencia();
  const VIAJE = 900;
  const hilo = (i: number) => q(s, `[data-hilo="${i}"]`);
  let abiertas = 0;
  const actualizar = () => pintar(s, abiertas > 0 ? 'ocupado' : 'libre', abiertas, (abiertas / CLIENTES) * 0.6);
  const pedir = (i: number, t: number) => {
    seq.tras(() => volar(escena, 'GET', { x: DESDE_X, y: yDe(i) }, { x: HASTA_X, y: yDe(i) }, VIAJE, 'azul mini'), t);
    seq.tras(() => {
      abiertas++;
      hilo(i).classList.add('abierto');
      actualizar();
    }, t + VIAJE);
  };
  pintar(s, 'libre', 0, 0);
  for (let i = 0; i < CLIENTES; i++) pedir(i, 400 + i * 350);
  // Tres reciben datos: su petición termina y vuelven a pedir enseguida.
  for (const i of [1, 3, 5]) {
    seq.tras(() => {
      abiertas--;
      hilo(i).classList.remove('abierto');
      actualizar();
      volar(escena, '¡datos!', { x: HASTA_X, y: yDe(i) }, { x: DESDE_X, y: yDe(i) }, VIAJE, 'verde mini');
    }, 5000 + i * 200);
    pedir(i, 6400 + i * 200);
  }
  return seq.parar;
}
