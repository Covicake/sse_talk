import type { Diapositiva } from '../deck.ts';
import { crearSecuencia, juntar, tras, volar } from '../animacion.ts';
import { resaltar } from '../resaltar.ts';
import { esc, q, qa } from '../util.ts';
import { fichaVaras } from '../varas.ts';

export const sseIdea: Diapositiva = {
  id: 'sse-idea',
  pasos: 3,
  html: `<h2 class="titulo">Una respuesta <span class="amarillo">que no termina</span></h2>
    <div class="escena" data-escena>
      <div class="caja izq">Cliente<small>EventSource</small></div>
      <div class="caja der">Servidor<small>text/event-stream</small></div>
      <div class="tuberia viva"></div>
      <div class="etiqueta-escena">una petición · una respuesta abierta · el servidor habla cuando quiere</div>
    </div>
    ${fichaVaras(
      { nivel: 'bien', valor: 'Baja', texto: 'Una conexión ya abierta: el evento sale en cuanto existe' },
      { nivel: 'bien', valor: 'Baja', texto: 'Una conexión por cliente y ninguna petición repetida' },
      { nivel: 'bien', valor: 'Baja', texto: 'Reconexión y cursor ya vienen en el navegador, y sigue siendo HTTP' },
    )}`,
  entrar: (s) => {
    const escena = q(s, '[data-escena]');
    const seq = crearSecuencia();
    const VIAJE = 1800;
    seq.tras(() => volar(escena, 'GET /events', { x: 560, y: 105 }, { x: 1120, y: 105 }, VIAJE, 'azul'), 400);
    // Seis eventos y se queda abierta, en silencio.
    ['data: 1', 'event: pedido', 'data: 2', 'id: 43', 'data: 3', ': ping'].forEach((t, i) => {
      seq.tras(() => volar(escena, t, { x: 1120, y: 245 }, { x: 560, y: 245 }, VIAJE, t.startsWith(':') ? 'gris' : 'verde'), 2600 + i * 1500);
    });
    return seq.parar;
  },
};

// --- protocolo ---------------------------------------------------------------
const TERMINAL: Array<{ t: string; campo?: string; cmd?: boolean }> = [
  { t: '$ curl -N https://sse.covicake.com/events', cmd: true },
  { t: 'retry: 3000', campo: 'retry' },
  { t: '' },
  { t: 'event: mensaje', campo: 'event' },
  { t: 'id: 42', campo: 'id' },
  { t: 'data: {"texto":"hola"}', campo: 'data' },
  { t: '' },
  { t: ': ping', campo: 'comentario' },
];
const ORDEN_CAMPOS = ['data', 'event', 'id', 'retry', 'comentario'] as const;

export const protocolo: Diapositiva = {
  id: 'protocolo',
  pasos: 5,
  html: `<h2 class="titulo">El protocolo: <span class="amarillo">texto y cuatro campos</span></h2>
    <div class="dos-columnas">
      <div class="terminal"><div class="barra-term"><i></i><i></i><i></i></div>${TERMINAL.map(
        (l) => `<span class="l${l.cmd ? ' cmd' : ''}"${l.campo ? ` data-campo="${l.campo}"` : ''} style="visibility:hidden">${esc(l.t)}</span>`,
      ).join('')}</div>
      <div class="campos">
        <div class="campo" data-paso="1"><code>data</code><span>El contenido: un JSON en una línea</span></div>
        <div class="campo" data-paso="2"><code>event</code><span>El nombre del evento</span></div>
        <div class="campo" data-paso="3"><code>id</code><span>El cursor para recuperar lo perdido</span></div>
        <div class="campo" data-paso="4"><code>retry</code><span>Cuánto espera antes de reconectar</span></div>
        <div class="campo" data-paso="5"><code>:</code><span>Un comentario: el latido que el cliente ignora</span></div>
      </div>
    </div>`,
  entrar: (s) => {
    const lineas = qa(s, '.terminal .l');
    lineas.forEach((l) => (l.style.visibility = 'hidden'));
    return juntar(...lineas.map((l, i) => tras(() => (l.style.visibility = 'visible'), 350 + i * 420)));
  },
  alPaso: (s, paso) => {
    const activo = ORDEN_CAMPOS[paso - 1];
    for (const l of qa(s, '.terminal .l[data-campo]')) l.classList.toggle('on', l.dataset['campo'] === activo);
  },
};

// --- código ------------------------------------------------------------------
const lineas = (codigo: string[], grupos?: number[]) =>
  codigo.map((l, i) => `<span class="l"${grupos?.[i] ? ` data-g="${grupos[i]}"` : ''}>${resaltar(l) || ' '}</span>`).join('');

const SERVIDOR = [
  'const clientes = new Set<ServerResponse>();',
  '',
  'createServer((req, res) => {',
  '  res.writeHead(200, {',
  "    'Content-Type': 'text/event-stream',",
  "    'Cache-Control': 'no-cache',",
  '  });',
  '  clientes.add(res);',
  "  res.on('close', () => clientes.delete(res));",
  '}).listen(3000);',
  '',
  'function emitir(e: Evento) {',
  '  const mensaje = formatearEvento(e);',
  '  for (const res of clientes) res.write(mensaje);',
  '}',
];
// Grupo de cada línea: 1 cabeceras, 2 lista de suscriptores, 3 escribir en todos.
const GRUPOS_SERVIDOR = [2, 0, 0, 1, 1, 1, 1, 2, 2, 0, 0, 3, 3, 3, 3];

const FORMATEAR = [
  'function formatearEvento(e: Evento) {',
  '  return [',
  '    `id: ${e.id}`,',
  '    `event: ${e.evento}`,',
  '    `data: ${JSON.stringify(e.data)}`,',
  "    '',",
  "    '',",
  "  ].join('\\n');",
  '}',
];

export const servidor: Diapositiva = {
  id: 'servidor',
  pasos: 3,
  html: `<h2 class="titulo">Esto es <span class="amarillo">todo el servidor</span></h2>
    <div class="dos-columnas" style="grid-template-columns:1.3fr 1fr;margin-bottom:64px">
      <div class="codigo todo" style="font-size:28px;line-height:1.4;align-self:start">${lineas(SERVIDOR, GRUPOS_SERVIDOR)}</div>
      <div class="campos" style="justify-content:flex-start;gap:14px">
        <div class="campo" data-paso="1"><code>1</code><span>Las cabeceras</span></div>
        <div class="campo" data-paso="2"><code>2</code><span>La lista de suscriptores</span></div>
        <div class="campo" data-paso="3"><code>3</code><span>Escribir en todos</span></div>
        <div data-paso="3"><p class="sub" style="margin:8px 0 10px;font-size:26px">Y el formato del evento, aparte:</p>
          <div class="codigo todo" style="font-size:24px;line-height:1.4;padding:20px 16px">${lineas(FORMATEAR)}</div></div>
      </div>
    </div>`,
  alPaso: (s, paso) => {
    const codigo = q(s, '.codigo');
    codigo.classList.toggle('todo', paso === 0);
    for (const l of qa(codigo, '.l')) l.classList.toggle('on', paso > 0 && l.dataset['g'] === String(paso));
  },
};

const NATIVO = [
  "const es = new EventSource('/events');",
  '',
  "es.addEventListener('progreso', (e) => {",
  '  const { pct } = JSON.parse(e.data);',
  '  actualizarBarra(pct);',
  '});',
  '',
  'es.close(); // cuando ya no hace falta',
];
const HOOK = [
  'function useEventSource<T>(url: string, evento: string) {',
  '  const [data, setData] = useState<T | null>(null);',
  "  const [estado, setEstado] = useState('conectando');",
  '',
  '  useEffect(() => {',
  '    const es = new EventSource(url);',
  "    es.onopen = () => setEstado('abierto');",
  '    es.addEventListener(evento, (e) =>',
  '      setData(JSON.parse(e.data)));',
  '    return () => es.close();',
  '  }, [url, evento]);',
  '',
  '  return { data, estado };',
  '}',
];

export const cliente: Diapositiva = {
  id: 'cliente',
  pasos: 1,
  html: `<h2 class="titulo">El cliente: <span class="amarillo">EventSource</span></h2>
    <div class="dos-columnas" style="grid-template-columns:1fr 1.15fr">
      <div><p class="sub" style="margin:0 0 16px;font-size:30px">Nativo, sin librerías</p><div class="codigo todo" style="font-size:27px">${lineas(NATIVO)}</div></div>
      <div data-paso="1"><p class="sub" style="margin:0 0 16px;font-size:30px">En React</p><div class="codigo todo" style="font-size:25px">${lineas(HOOK)}</div></div>
    </div>`,
};

// --- React: cuatro cosas, con su código -------------------------------------
const tarjetaReact = (paso: number, icono: string, titulo: string, texto: string, codigo: string[], marcadas: number[] = []) =>
  `<div class="tarjeta con-codigo" data-paso="${paso}">
    <div class="cabecera-tarjeta"><span class="icono-g">${icono}</span><h3>${titulo}</h3></div>
    <p>${texto}</p>
    <div class="codigo todo">${codigo
      .map((l, i) => `<span class="l${marcadas.includes(i) ? ' on' : ''}">${resaltar(l) || ' '}</span>`)
      .join('')}</div>
  </div>`;

export const react: Diapositiva = {
  id: 'react',
  pasos: 4,
  html: `<h2 class="titulo">En React: <span class="amarillo">cuatro cosas</span></h2>
    <div class="mosaico c2 compacto">
      ${tarjetaReact(1, '🧹', 'Limpieza', 'close() al desmontar. StrictMode monta dos veces: sin esto verás dos conexiones.', [
        'useEffect(() => {',
        '  const es = new EventSource(url);',
        '  return () => es.close();',
        '}, [url]);',
      ], [2])}
      ${tarjetaReact(2, '🚦', 'Estado de conexión', 'Parte de la experiencia: lo que ve el usuario cuando se corta.', [
        "es.onopen = () => setEstado('abierto');",
        'es.onerror = () => setEstado(',
        "  es.readyState === EventSource.CLOSED",
        "    ? 'cerrado' : 'conectando');",
      ])}
      ${tarjetaReact(3, '🔗', 'Una sola conexión', 'No una por componente: un store externo y useSyncExternalStore.', [
        '// store.ts, fuera de React',
        "export const es = new EventSource('/events');",
        '',
        '// en cualquier componente',
        'const estado = useSyncExternalStore(',
        '  store.suscribir, store.estado);',
      ], [4, 5])}
      ${tarjetaReact(4, '📊', 'Frecuencia', 'Un setState por evento son renders sin parar. Agrupa los cambios.', [
        'es.onmessage = (e) => {',
        '  cola.push(JSON.parse(e.data)); // no renderiza',
        '};',
        '// como mucho cuatro renders por segundo',
        'setInterval(() => setEventos([...cola]), 250);',
      ], [4])}
    </div>`,
};
