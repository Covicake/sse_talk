import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { TIPOS_REACCION, type Estado } from '@sse-talk/shared';
import { BufferReplay } from './buffer.ts';
import type { Config } from './config.ts';
import { servirEstatico } from './estaticos.ts';
import { transmitirTexto } from './generar.ts';
import { Hub } from './hub.ts';
import { GestorPagina } from './paginas.ts';
import { ErrorHttp, ipDelCliente, leerCuerpoJson, tokenValido } from './http.ts';
import { LimiteTasa } from './limites.ts';
import { Agregador } from './stats.ts';
import {
  validarClienteId,
  validarCorte,
  validarMensaje,
  validarPagina,
  validarReaccion,
  validarVotacion,
  validarVoto,
} from './validacion.ts';
import { GestorVotacion } from './votacion.ts';

const MAX_CUERPO = 1024;

const json = (res: ServerResponse, status: number, cuerpo: unknown): void => {
  const texto = JSON.stringify(cuerpo);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(texto),
  });
  res.end(texto);
};

const vacio = (res: ServerResponse, status: number): void => {
  res.writeHead(status);
  res.end();
};

export function crearServidor(cfg: Config): { server: Server; detener(): void } {
  const buffer = new BufferReplay(500);
  const hub = new Hub({ buffer, maxConexiones: cfg.maxConexiones, maxPorIp: cfg.maxPorIp });
  const votacion = new GestorVotacion();
  const pagina = new GestorPagina();
  const agregador = new Agregador(60);
  const limiteReaccion = new LimiteTasa(20);
  const limiteReaccionIp = new LimiteTasa(cfg.limiteReaccionesIp ?? 200);
  const limiteVotoIp = new LimiteTasa(cfg.limiteVotosIp ?? 30);
  const maxGenerarPorIp = cfg.maxGenerarPorIp ?? 3;
  const generando = new Set<string>();
  const generandoPorIp = new Map<string, number>();
  const epoca = Date.now();

  const estado = (): Estado => ({
    clientes: hub.numClientes,
    votacion: votacion.actual,
    totales: votacion.totales,
    historial: agregador.historial,
    epoca,
    pagina: pagina.actual,
  });

  // `stats` solo se emite cuando hay algo que contar: reacciones, un cambio de asistentes, o el
  // segundo final a cero que cierra una racha. En reposo el flujo calla (el cliente alarga la gráfica
  // con su propio reloj). El historial sí guarda todos los segundos, para quien llegue tarde.
  let clientesEmitidos = 0;
  let habiaReacciones = false;
  const temporizadorStats = setInterval(() => {
    const stats = agregador.cerrarSegundo(Date.now(), hub.numClientes);
    const hayReacciones = TIPOS_REACCION.some((t) => stats.reacciones[t] > 0);
    if (hayReacciones || habiaReacciones || stats.clientes !== clientesEmitidos) {
      hub.difundirEstado('stats', stats);
      clientesEmitidos = stats.clientes;
    }
    habiaReacciones = hayReacciones;
  }, cfg.statsMs);
  const temporizadorLatido = setInterval(() => hub.latido(), cfg.latidoMs);
  temporizadorStats.unref();
  temporizadorLatido.unref();

  const origenValido = (req: IncomingMessage): boolean => {
    const origen = req.headers.origin;
    return !origen || !cfg.publicOrigin || origen === cfg.publicOrigin;
  };

  function eventos(req: IncomingMessage, res: ServerResponse, url: URL): void {
    const cliente = validarClienteId(url.searchParams.get('c'));
    if (!cliente) return json(res, 400, { error: 'identificador de cliente inválido' });
    // Un EventSource nuevo (reapertura manual tras un 502/503) no manda la cabecera: el cliente usa la query.
    const cabecera = req.headers['last-event-id'] ?? url.searchParams.get('lastEventId') ?? undefined;
    const lastEventId = typeof cabecera === 'string' && /^\d+$/.test(cabecera) ? Number(cabecera) : undefined;

    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('X-Accel-Buffering', 'no');
    const resultado = hub.conectar(res, { ip: ipDelCliente(req, cfg.trustProxy), lastEventId, estado });
    if (resultado !== 'ok') {
      res.removeHeader('X-Accel-Buffering');
      res.setHeader('Retry-After', '5');
      return json(res, 503, { error: resultado });
    }
    res.flushHeaders();
    req.socket.setNoDelay(true);
    req.socket.setKeepAlive(true);
  }

  function generar(req: IncomingMessage, res: ServerResponse): void {
    if (!origenValido(req)) return json(res, 403, { error: 'origen no permitido' });
    const cliente = validarClienteId(req.headers['x-cliente']);
    if (!cliente) return json(res, 400, { error: 'falta X-Cliente' });
    const ip = ipDelCliente(req, cfg.trustProxy);
    if (generando.has(cliente) || generando.size >= 100 || (generandoPorIp.get(ip) ?? 0) >= maxGenerarPorIp) {
      return json(res, 429, { error: 'ya hay un texto generándose' });
    }
    generando.add(cliente);
    generandoPorIp.set(ip, (generandoPorIp.get(ip) ?? 0) + 1);
    res.on('close', () => {
      generando.delete(cliente);
      const quedan = (generandoPorIp.get(ip) ?? 1) - 1;
      if (quedan <= 0) generandoPorIp.delete(ip);
      else generandoPorIp.set(ip, quedan);
    });
    transmitirTexto(res, cfg.retardoTokenMs === undefined ? {} : { retardoMs: cfg.retardoTokenMs });
  }

  async function publico(ruta: string, req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (!origenValido(req)) return json(res, 403, { error: 'origen no permitido' });
    const cliente = validarClienteId(req.headers['x-cliente']);
    if (!cliente) return json(res, 400, { error: 'falta X-Cliente' });

    const ip = ipDelCliente(req, cfg.trustProxy);
    if (ruta === '/reaccion') {
      if (!limiteReaccionIp.permitir(ip) || !limiteReaccion.permitir(cliente)) {
        return json(res, 429, { error: 'demasiadas reacciones' });
      }
      const tipo = validarReaccion(await leerCuerpoJson(req, MAX_CUERPO));
      if (!tipo) return json(res, 400, { error: 'tipo de reacción inválido' });
      agregador.registrar(tipo);
      return vacio(res, 204);
    }

    if (!limiteVotoIp.permitir(ip)) return json(res, 429, { error: 'demasiados votos desde esta IP' });
    const opcion = validarVoto(await leerCuerpoJson(req, MAX_CUERPO));
    if (opcion === null) return json(res, 400, { error: 'voto inválido' });
    switch (votacion.votar(cliente, opcion)) {
      case 'ok':
        hub.difundirRegistro('votos', { totales: votacion.totales });
        return vacio(res, 204);
      case 'invalida':
        return json(res, 400, { error: 'opción fuera de rango' });
      default:
        return json(res, 409, { error: 'votación cerrada o voto repetido' });
    }
  }

  async function admin(ruta: string, req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (!origenValido(req)) return json(res, 403, { error: 'origen no permitido' });
    if (!tokenValido(req.headers.authorization, cfg.adminToken)) return json(res, 401, { error: 'no autorizado' });

    switch (ruta) {
      case '/admin/mensaje': {
        const texto = validarMensaje(await leerCuerpoJson(req, MAX_CUERPO));
        if (texto === null) return json(res, 400, { error: 'mensaje inválido' });
        return json(res, 200, { id: hub.difundirRegistro('mensaje', { texto }) });
      }
      case '/admin/votacion': {
        const v = validarVotacion(await leerCuerpoJson(req, MAX_CUERPO));
        if (!v) return json(res, 400, { error: 'votación inválida' });
        votacion.abrir(v.pregunta, v.opciones);
        hub.difundirRegistro('votacion', votacion.actual);
        hub.difundirRegistro('votos', { totales: votacion.totales });
        return json(res, 200, { ok: true });
      }
      case '/admin/votacion/cerrar':
        if (!votacion.actual) return json(res, 409, { error: 'no hay votación' });
        votacion.cerrar();
        hub.difundirRegistro('votacion', votacion.actual);
        return json(res, 200, { ok: true });
      case '/admin/pagina': {
        const orden = validarPagina(await leerCuerpoJson(req, MAX_CUERPO));
        if (!orden) return json(res, 400, { error: 'página inválida' });
        if ('pagina' in orden) pagina.ir(orden.pagina);
        else if (orden.accion === 'siguiente') pagina.siguiente();
        else pagina.anterior();
        hub.difundirRegistro('pagina', { pagina: pagina.actual });
        return json(res, 200, { pagina: pagina.actual });
      }
      case '/admin/corte': {
        const corte = validarCorte(await leerCuerpoJson(req, MAX_CUERPO));
        if (!corte) return json(res, 400, { error: 'parámetros de corte inválidos' });
        const cerradas = hub.numClientes;
        hub.cortar(corte);
        return json(res, 200, { cerradas });
      }
      case '/admin/reset':
        votacion.reiniciar();
        pagina.reiniciar();
        agregador.reiniciar();
        hub.reiniciar(estado());
        return json(res, 200, { ok: true });
      default:
        return json(res, 404, { error: 'no encontrado' });
    }
  }

  async function manejar(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const ruta = url.pathname;
    const metodo = req.method ?? 'GET';

    if (ruta === '/api/health') return metodo === 'GET' ? json(res, 200, { ok: true }) : json(res, 405, { error: 'método no permitido' });
    if (ruta === '/events') return metodo === 'GET' ? eventos(req, res, url) : json(res, 405, { error: 'método no permitido' });
    if (ruta === '/reaccion' || ruta === '/voto') {
      return metodo === 'POST' ? publico(ruta, req, res) : json(res, 405, { error: 'método no permitido' });
    }
    if (ruta === '/generar') {
      return metodo === 'POST' ? generar(req, res) : json(res, 405, { error: 'método no permitido' });
    }
    if (ruta.startsWith('/admin/')) {
      return metodo === 'POST' ? admin(ruta, req, res) : json(res, 405, { error: 'método no permitido' });
    }
    if (cfg.staticDir && (metodo === 'GET' || metodo === 'HEAD')) {
      const bruta = (req.url ?? '/').split('?')[0] ?? '/';
      return servirEstatico(cfg.staticDir, bruta, req, res);
    }
    return json(res, 404, { error: 'no encontrado' });
  }

  const server = createServer((req, res) => {
    manejar(req, res).catch((error: unknown) => {
      if (res.headersSent) return void res.end();
      if (error instanceof ErrorHttp) {
        res.setHeader('Connection', 'close');
        return json(res, error.status, { error: error.message });
      }
      console.error(error);
      json(res, 500, { error: 'error interno' });
    });
  });

  return {
    server,
    detener() {
      clearInterval(temporizadorStats);
      clearInterval(temporizadorLatido);
      server.closeAllConnections();
      server.close();
    },
  };
}
