import type { Diapositiva } from '../deck.ts';
import { crearSecuencia, repetir, volar } from '../animacion.ts';
import { q } from '../util.ts';
import { fichaVaras } from '../varas.ts';
import { conmutar, escenaMultitud, multitudLargo, multitudPolling, registrarSolo } from '../multitud.ts';

// Centros de los paquetes. La petición viaja por encima de la tubería y la respuesta por debajo.
const IDA = { desde: { x: 560, y: 105 }, hasta: { x: 1120, y: 105 } };
const VUELTA = { desde: { x: 1120, y: 245 }, hasta: { x: 560, y: 245 } };
const VIAJE = 1600; // ms que tarda un paquete en cruzar: lo bastante despacio para leerlo

export const polling: Diapositiva = {
  id: 'polling',
  pasos: 3,
  html: `<h2 class="titulo">Polling: <span class="amarillo">¿ya?</span> ¿ya? ¿ya?</h2>
    <div class="escena" data-escena data-solo>
      <div class="caja izq">Cliente</div><div class="caja der">Servidor</div><div class="tuberia"></div>
    </div>
    <div class="contadores" data-solo><span>peticiones<strong data-n>0</strong></span><span>respuestas vacías<strong data-vacias>0</strong></span></div>
    ${escenaMultitud('peticiones', 'con mil clientes cada dos segundos, son 500 peticiones por segundo… casi todas vacías')}
    ${fichaVaras(
      { nivel: 'mal', valor: 'Alta', texto: 'Tarda hasta un intervalo entero en enterarse' },
      { nivel: 'mal', valor: 'Alta', texto: 'Una petición por cliente y por intervalo, casi todas vacías' },
      { nivel: 'bien', valor: 'Mínima', texto: 'Un setInterval y un fetch' },
    )}`,
  entrar: (s) => {
    const escena = q(s, '[data-escena]');
    q(s, '[data-n]').textContent = '0';
    q(s, '[data-vacias]').textContent = '0';
    const seq = crearSecuencia();
    const CADA = 2700;
    let vacias = 0;
    // Seis preguntas; solo la última trae datos. Luego la escena se queda quieta con el recuento.
    for (let i = 1; i <= 6; i++) {
      const t = 500 + (i - 1) * CADA;
      seq.tras(() => volar(escena, '¿ya?', IDA.desde, IDA.hasta, VIAJE, 'azul'), t);
      seq.tras(() => {
        const vacia = i < 6;
        volar(escena, vacia ? 'nada' : '¡datos!', VUELTA.desde, VUELTA.hasta, VIAJE, vacia ? 'gris' : 'verde');
        if (vacia) vacias++;
        q(s, '[data-n]').textContent = String(i);
        q(s, '[data-vacias]').textContent = String(vacias);
      }, t + VIAJE);
    }
    return registrarSolo(s, seq.parar);
  },
  alPaso: (s, paso) => conmutar(s, paso, multitudPolling),
};

export const largo: Diapositiva = {
  id: 'largo',
  pasos: 3,
  html: `<h2 class="titulo">Long polling: <span class="amarillo">la petición espera</span></h2>
    <div class="escena" data-escena data-solo>
      <div class="caja izq">Cliente</div><div class="caja der">Servidor</div><div class="tuberia"></div>
      <div class="etiqueta-escena" data-estado></div>
    </div>
    <div class="contadores" data-solo><span>peticiones abiertas<strong data-n>0</strong></span></div>
    ${escenaMultitud('conexiones abiertas', 'cada cliente es una conexión colgada en el servidor: con mil clientes, mil conexiones')}
    ${fichaVaras(
      { nivel: 'bien', valor: 'Baja', texto: 'Llega en cuanto hay dato; solo falla en el hueco al volver a pedir' },
      { nivel: 'medio', valor: 'Media', texto: 'Una conexión abierta por cliente y una petición nueva tras cada dato' },
      { nivel: 'medio', valor: 'Media', texto: 'Timeouts, reconexión y no perder lo que pasa entre dos peticiones' },
    )}`,
  entrar: (s) => {
    const escena = q(s, '[data-escena]');
    const estadoEl = q(s, '[data-estado]');
    q(s, '[data-n]').textContent = '0';
    estadoEl.textContent = '';
    const seq = crearSecuencia();
    const limpiezas: Array<() => void> = [seq.parar];
    const ESPERA = 3600;
    const CICLO = VIAJE + ESPERA + VIAJE + 900;
    // Dos vueltas completas: pide, espera, recibe y vuelve a pedir enseguida.
    for (let k = 1; k <= 2; k++) {
      const t = 500 + (k - 1) * CICLO;
      seq.tras(() => {
        q(s, '[data-n]').textContent = String(k);
        volar(escena, 'GET /novedades', IDA.desde, IDA.hasta, VIAJE, 'azul');
      }, t);
      seq.tras(() => {
        let decimas = 0;
        limpiezas.push(
          repetir(() => (estadoEl.textContent = `esperando… ${(++decimas / 10).toFixed(1)} s`), 100, ESPERA / 100 - 1),
        );
      }, t + VIAJE);
      seq.tras(() => {
        estadoEl.textContent = '';
        volar(escena, '¡datos!', VUELTA.desde, VUELTA.hasta, VIAJE, 'verde');
      }, t + VIAJE + ESPERA);
    }
    return registrarSolo(s, () => limpiezas.forEach((l) => l()));
  },
  alPaso: (s, paso) => conmutar(s, paso, multitudLargo),
};

export const websocket: Diapositiva = {
  id: 'websocket',
  pasos: 3,
  html: `<h2 class="titulo">WebSockets: <span class="amarillo">un teléfono</span> abierto</h2>
    <div class="escena" data-escena>
      <div class="caja izq">Cliente</div><div class="caja der">Servidor</div><div class="tuberia viva"></div>
      <span class="pildora amarilla" style="position:absolute;left:560px;top:10px;font-size:32px">Upgrade: websocket</span>
      <div class="etiqueta-escena">dos sentidos · texto y binario · protocolo propio</div>
    </div>
    <div class="contadores"><span>mensajes<strong data-n>0</strong></span></div>
    ${fichaVaras(
      { nivel: 'bien', valor: 'Baja', texto: 'El mensaje sale al instante, en los dos sentidos' },
      { nivel: 'bien', valor: 'Baja', texto: 'Una conexión por cliente y muy poco overhead por mensaje' },
      { nivel: 'mal', valor: 'Alta', texto: 'Protocolo propio, reconexión a mano e infraestructura que lo permita' },
    )}`,
  entrar: (s) => {
    const escena = q(s, '[data-escena]');
    q(s, '[data-n]').textContent = '0';
    let n = 0;
    // Una sala de chat: ocho mensajes, y no siempre se alternan; el servidor también habla por su cuenta.
    const MENSAJES: Array<['ida' | 'vuelta', string]> = [
      ['ida', '«hola»'],
      ['vuelta', '«Ana: hola»'],
      ['vuelta', '«Ana escribe…»'],
      ['ida', '«¿qué tal?»'],
      ['vuelta', '«Ana: bien»'],
      ['vuelta', '«Luis se une»'],
      ['ida', '«bienvenido»'],
      ['vuelta', '«Luis: gracias»'],
    ];
    // Ocho mensajes; después queda abierto, quieto.
    return repetir(() => {
      const [sentido, texto] = MENSAJES[n] as ['ida' | 'vuelta', string];
      n++;
      if (sentido === 'ida') volar(escena, texto, IDA.desde, IDA.hasta, VIAJE, 'azul');
      else volar(escena, texto, VUELTA.desde, VUELTA.hasta, VIAJE, 'verde');
      q(s, '[data-n]').textContent = String(n);
    }, 1100, 8);
  },
};

export const infra: Diapositiva = {
  id: 'infra',
  pasos: 5,
  html: `<h2 class="titulo mediano">WebSockets: <span class="amarillo">el coste que no se ve</span></h2>
    <div class="cadena" data-cadena>
      <div class="enlace" style="left:200px;right:200px"></div>
      <div class="nodo cli">Cliente</div>
      <div class="nodo medio">Balanceador</div>
      <div class="nodo medio">Proxy</div>
      <div class="nodo medio">WAF</div>
      <div class="nodo srv">Servidor</div>
    </div>
    <div class="mosaico c4 compacto" style="margin-top:36px">
      <div class="tarjeta" data-paso="1"><div class="icono-g">🔀</div><h3>Upgrade en cada salto</h3><p>Cada capa tiene que dejarlo pasar</p></div>
      <div class="tarjeta" data-paso="2"><div class="icono-g">⏳</div><h3>Timeout de inactividad</h3><p>Cortan lo que lleva un minuto callado: ping y pong</p></div>
      <div class="tarjeta" data-paso="3"><div class="icono-g">🙈</div><h3>Se pierde la vista HTTP</h3><p>Logs, métricas, rate limiting y auth ya no ven cada mensaje</p></div>
      <div class="tarjeta" data-paso="4"><div class="icono-g">🔌</div><h3>Un TCP por socket</h3><p>Un despliegue las corta todas a la vez</p></div>
    </div>
    <p class="nota-pie" data-paso="5">Las conexiones largas también las tiene SSE. Lo que evita es el resto: <span class="amarillo">sigue siendo HTTP</span>.</p>`,
  entrar: (s) => {
    const cadena = q(s, '[data-cadena]');
    cadena.classList.remove('ciega');
    const seq = crearSecuencia();
    // El handshake cruza la cadena una vez; después los mensajes pasan y los nodos intermedios quedan «ciegos».
    seq.tras(() => volar(cadena, 'Upgrade', { x: 240, y: 20 }, { x: 1440, y: 20 }, 3200, 'azul'), 400);
    seq.tras(() => cadena.classList.add('ciega'), 3800);
    for (let i = 0; i < 3; i++) {
      seq.tras(() => volar(cadena, 'msg', { x: 240, y: 150 }, { x: 1440, y: 150 }, 2600, 'verde'), 4300 + i * 1000);
    }
    return seq.parar;
  },
};
