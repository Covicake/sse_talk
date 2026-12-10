import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { crearServidor } from '../src/app.ts';
import type { Config } from '../src/config.ts';
import { abrirSSE, esperar, pedir } from './ayudas.ts';

const TOKEN = 'token-de-prueba';
const ORIGEN = 'https://sse.test';
const cid = (n: number) => `cliente${String(n).padStart(4, '0')}`;

const abiertos: Array<{ detener(): void }> = [];
afterEach(() => {
  while (abiertos.length) abiertos.pop()?.detener();
});

async function arrancar(o: Partial<Config> = {}) {
  const cfg: Config = {
    port: 0, adminToken: TOKEN, publicOrigin: ORIGEN, maxConexiones: 50, maxPorIp: 50,
    trustProxy: false, latidoMs: 1_000_000, statsMs: 1_000_000, ...o,
  };
  const app = crearServidor(cfg);
  abiertos.push(app);
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
  const json = (cuerpo: unknown) => JSON.stringify(cuerpo);
  const admin = (ruta: string, cuerpo?: unknown) =>
    pedir(base, `/admin/${ruta}`, {
      metodo: 'POST', headers: { authorization: `Bearer ${TOKEN}` },
      ...(cuerpo === undefined ? {} : { cuerpo: json(cuerpo) }),
    });
  const publico = (ruta: string, cliente: number | null, cuerpo: unknown, headers: Record<string, string> = {}) =>
    pedir(base, ruta, {
      metodo: 'POST', cuerpo: typeof cuerpo === 'string' ? cuerpo : json(cuerpo),
      headers: { ...(cliente === null ? {} : { 'x-cliente': cid(cliente) }), ...headers },
    });
  const sse = (n: number, lastEventId?: string, headers?: Record<string, string>) =>
    abrirSSE(`${base}/events?c=${cid(n)}`, { ...(lastEventId ? { lastEventId } : {}), ...(headers ? { headers } : {}) });
  return { app, base, admin, publico, sse };
}

const nombres = (s: { eventos: Array<{ evento: string }> }) => s.eventos.map((e) => e.evento);

describe('GET /events', () => {
  it('abre el flujo con retry y estado', async () => {
    const s = await arrancar();
    const c = await s.sse(1);
    expect(c.res.status).toBe(200);
    expect(c.res.headers.get('content-type')).toBe('text/event-stream');
    expect(c.res.headers.get('cache-control')).toBe('no-cache');
    await esperar(() => expect(nombres(c)).toContain('estado'));
    expect(c.crudo.startsWith('retry: 3000\n\n')).toBe(true);
    c.cerrar();
  });

  it('sin identificador de cliente válido responde 400', async () => {
    const s = await arrancar();
    expect((await pedir(s.base, '/events')).status).toBe(400);
    expect((await pedir(s.base, '/events?c=x')).status).toBe(400);
  });

  it('manda el latido en torno a latidoMs', async () => {
    const s = await arrancar({ latidoMs: 50 });
    const c = await s.sse(1);
    await esperar(() => expect(c.crudo).toContain(': ping'));
    c.cerrar();
  });

  it('rechaza con 503 y Retry-After al superar el tope por IP', async () => {
    const s = await arrancar({ maxPorIp: 2, trustProxy: true });
    const ip = { 'x-forwarded-for': '9.9.9.9' };
    const a = await s.sse(1, undefined, ip);
    const b = await s.sse(2, undefined, ip);
    const c = await s.sse(3, undefined, ip);
    expect([a.res.status, b.res.status, c.res.status]).toEqual([200, 200, 503]);
    expect(c.res.headers.get('retry-after')).not.toBeNull();
    [a, b, c].forEach((x) => x.cerrar());
  });
});

describe('POST /reaccion', () => {
  it('cuenta la reacción y la emite en el siguiente stats', async () => {
    const s = await arrancar({ statsMs: 50 });
    const c = await s.sse(1);
    expect((await s.publico('/reaccion', 1, { tipo: 'aplauso' })).status).toBe(204);
    await esperar(() =>
      expect(c.eventos.some((e) => e.evento === 'stats' && (e.data as { reacciones: { aplauso: number } }).reacciones.aplauso >= 1)).toBe(true),
    );
    c.cerrar();
  });

  it('rechaza entradas inválidas con 4xx', async () => {
    const s = await arrancar();
    expect((await s.publico('/reaccion', 1, { tipo: 'otra' })).status).toBe(400);
    expect((await s.publico('/reaccion', null, { tipo: 'aplauso' })).status).toBe(400);
    expect((await s.publico('/reaccion', 1, '{roto')).status).toBe(400);
    expect((await s.publico('/reaccion', 1, 'x'.repeat(1500))).status).toBe(413);
  });

  it('limita a 20 por segundo y cliente', async () => {
    const s = await arrancar();
    const estados: number[] = [];
    for (let i = 0; i < 25; i++) estados.push((await s.publico('/reaccion', 1, { tipo: 'risa' })).status);
    expect(estados.slice(0, 20).every((e) => e === 204)).toBe(true);
    expect(estados.slice(20)).toContain(429);
  });

  it('rechaza con 403 un Origin que no es el público y deja pasar el correcto o la ausencia', async () => {
    const s = await arrancar();
    expect((await s.publico('/reaccion', 1, { tipo: 'risa' }, { origin: 'https://evil.test' })).status).toBe(403);
    expect((await s.publico('/reaccion', 1, { tipo: 'risa' }, { origin: ORIGEN })).status).toBe(204);
    expect((await s.publico('/reaccion', 1, { tipo: 'risa' })).status).toBe(204);
  });
});

describe('límites por IP (los identificadores de cliente los elige quien llama)', () => {
  const ip = { 'x-forwarded-for': '7.7.7.7' };

  it('limita las reacciones por IP aunque se roten los identificadores de cliente', async () => {
    const s = await arrancar({ trustProxy: true, limiteReaccionesIp: 5 });
    const estados: number[] = [];
    for (let i = 1; i <= 10; i++) estados.push((await s.publico('/reaccion', i, { tipo: 'risa' }, ip)).status);
    expect(estados.slice(0, 5).every((e) => e === 204)).toBe(true);
    expect(estados.slice(5).every((e) => e === 429)).toBe(true);
    expect((await s.publico('/reaccion', 99, { tipo: 'risa' }, { 'x-forwarded-for': '8.8.8.8' })).status).toBe(204);
  });

  it('limita los votos por IP: los identificadores falsos no inflan la votación', async () => {
    const s = await arrancar({ trustProxy: true, limiteVotosIp: 2 });
    const c = await s.sse(50);
    await s.admin('votacion', { pregunta: 'p', opciones: ['a', 'b'] });
    const estados: number[] = [];
    for (let i = 1; i <= 5; i++) estados.push((await s.publico('/voto', i, { opcion: 0 }, ip)).status);
    expect(estados).toEqual([204, 204, 429, 429, 429]);
    await esperar(() => expect(c.eventos.at(-1)).toMatchObject({ evento: 'votos', data: { totales: [2, 0] } }));
    c.cerrar();
  });
});

describe('votación', () => {
  it('flujo completo: abrir, votar, duplicado y cierre', async () => {
    const s = await arrancar();
    const c = await s.sse(1);
    expect((await s.admin('votacion', { pregunta: '¿Qué usabas?', opciones: ['polling', 'ws', 'nada'] })).status).toBe(200);
    await esperar(() => expect(nombres(c)).toEqual(expect.arrayContaining(['votacion', 'votos'])));
    expect((await s.publico('/voto', 1, { opcion: 1 })).status).toBe(204);
    await esperar(() => expect(c.eventos.at(-1)).toMatchObject({ evento: 'votos', data: { totales: [0, 1, 0] } }));
    const antes = nombres(c).length;
    expect((await s.publico('/voto', 1, { opcion: 2 })).status).toBe(409);
    expect((await s.publico('/voto', 2, { opcion: 9 })).status).toBe(400);
    expect((await s.publico('/voto', null, { opcion: 0 })).status).toBe(400);
    await new Promise((r) => setTimeout(r, 100));
    expect(nombres(c)).toHaveLength(antes);
    expect((await s.admin('votacion/cerrar')).status).toBe(200);
    await esperar(() => expect(c.eventos.at(-1)).toMatchObject({ evento: 'votacion', data: { abierta: false } }));
    expect((await s.publico('/voto', 3, { opcion: 0 })).status).toBe(409);
    c.cerrar();
  });
});

describe('administración', () => {
  it('exige el token en todas las rutas', async () => {
    const s = await arrancar();
    for (const ruta of ['mensaje', 'votacion', 'votacion/cerrar', 'corte', 'reset', 'pagina']) {
      expect((await pedir(s.base, `/admin/${ruta}`, { metodo: 'POST' })).status).toBe(401);
      const mal = await pedir(s.base, `/admin/${ruta}`, { metodo: 'POST', headers: { authorization: 'Bearer mal' } });
      expect(mal.status).toBe(401);
    }
    expect((await s.admin('mensaje', { texto: 'hola' })).status).toBe(200);
  });

  it('rechaza cuerpos inválidos sin emitir nada', async () => {
    const s = await arrancar();
    expect((await s.admin('mensaje', { texto: '' })).status).toBe(400);
    expect((await s.admin('votacion', { pregunta: 'p', opciones: ['a'] })).status).toBe(400);
    expect((await s.admin('corte', { retryMs: 5 })).status).toBe(400);
  });

  it('reset: los clientes reciben un estado nuevo y los ids no retroceden', async () => {
    const s = await arrancar();
    const c = await s.sse(1);
    await s.admin('votacion', { pregunta: 'p', opciones: ['a', 'b'] });
    const { id: antes } = JSON.parse((await s.admin('mensaje', { texto: 'uno' })).texto) as { id: number };
    await s.admin('reset');
    await esperar(() =>
      expect(c.eventos.at(-1)).toMatchObject({ evento: 'estado', data: { votacion: null, totales: [] } }),
    );
    const { id: despues } = JSON.parse((await s.admin('mensaje', { texto: 'dos' })).texto) as { id: number };
    expect(despues).toBeGreaterThan(antes);
    c.cerrar();
  });
});

describe('replay y corte', () => {
  it('reenvía solo lo posterior a Last-Event-ID, entre retry y estado', async () => {
    const s = await arrancar();
    const c1 = await s.sse(1);
    await s.admin('mensaje', { texto: 'uno' });
    await esperar(() => expect(nombres(c1)).toContain('mensaje'));
    const ultimo = c1.eventos.filter((e) => e.evento === 'mensaje').at(-1)?.id as string;
    c1.cerrar();
    for (const t of ['dos', 'tres', 'cuatro']) await s.admin('mensaje', { texto: t });
    const c2 = await s.sse(1, ultimo);
    await esperar(() => expect(nombres(c2)).toContain('estado'));
    expect(nombres(c2)).toEqual(['mensaje', 'mensaje', 'mensaje', 'estado']);
    expect(c2.eventos.slice(0, 3).map((e) => (e.data as { texto: string }).texto)).toEqual(['dos', 'tres', 'cuatro']);
    expect(c2.crudo.startsWith('retry: 3000\n\n')).toBe(true);
    c2.cerrar();
  });

  it('acepta lastEventId por query cuando no hay cabecera, y la cabecera tiene prioridad', async () => {
    const s = await arrancar();
    for (const texto of ['uno', 'dos', 'tres']) await s.admin('mensaje', { texto });
    const textos = (c: { eventos: Array<{ evento: string; data: unknown }> }) =>
      c.eventos.filter((e) => e.evento === 'mensaje').map((e) => (e.data as { texto: string }).texto);
    const porQuery = await abrirSSE(`${s.base}/events?c=${cid(1)}&lastEventId=1`);
    await esperar(() => expect(nombres(porQuery)).toContain('estado'));
    expect(textos(porQuery)).toEqual(['dos', 'tres']);
    const prioridad = await abrirSSE(`${s.base}/events?c=${cid(2)}&lastEventId=1`, { lastEventId: '2' });
    await esperar(() => expect(nombres(prioridad)).toContain('estado'));
    expect(textos(prioridad)).toEqual(['tres']);
    const basura = await abrirSSE(`${s.base}/events?c=${cid(3)}&lastEventId=abc`);
    await esperar(() => expect(nombres(basura)).toContain('estado'));
    expect(textos(basura)).toEqual([]);
    [porQuery, prioridad, basura].forEach((c) => c.cerrar());
  });

  it('el estado lleva una época fija por proceso, para que los clientes detecten un reinicio', async () => {
    const s = await arrancar();
    const a = await s.sse(1);
    const b = await s.sse(2);
    await esperar(() => expect(nombres(a)).toContain('estado'));
    await esperar(() => expect(nombres(b)).toContain('estado'));
    const epoca = (c: typeof a) => (c.eventos.find((e) => e.evento === 'estado')?.data as { epoca: number }).epoca;
    expect(typeof epoca(a)).toBe('number');
    expect(epoca(a)).toBe(epoca(b));
    a.cerrar(); b.cerrar();
  });

  it('con un Last-Event-ID inventado o ausente de buffer sigue funcionando', async () => {
    const s = await arrancar();
    const c = await s.sse(1, '999999');
    await esperar(() => expect(nombres(c)).toEqual(['estado']));
    const d = await s.sse(2, 'basura');
    await esperar(() => expect(nombres(d)).toEqual(['estado']));
    c.cerrar(); d.cerrar();
  });

  it('corte en modo cerrar: termina el flujo tras retry y la reconexión recupera lo perdido', async () => {
    const s = await arrancar();
    const c = await s.sse(1);
    await s.admin('mensaje', { texto: 'antes' });
    await esperar(() => expect(nombres(c)).toContain('mensaje'));
    const ultimo = c.eventos.filter((e) => e.evento === 'mensaje').at(-1)?.id as string;
    expect((await s.admin('corte', { retryMs: 1000 })).status).toBe(200);
    await esperar(() => expect(c.terminado).toBe(true));
    expect(c.crudo.endsWith('retry: 1000\n\n')).toBe(true);
    for (const t of ['a', 'b', 'c']) await s.admin('mensaje', { texto: t });
    const r = await s.sse(1, ultimo);
    await esperar(() => expect(nombres(r)).toContain('estado'));
    expect(r.eventos.filter((e) => e.evento === 'mensaje').map((e) => (e.data as { texto: string }).texto)).toEqual(['a', 'b', 'c']);
    r.cerrar();
  });

  it('corte en modo 503: rechaza durante duracionMs y luego acepta', async () => {
    const s = await arrancar();
    expect((await s.admin('corte', { modo: '503', retryMs: 1000, duracionMs: 300 })).status).toBe(200);
    expect((await pedir(s.base, `/events?c=${cid(1)}`)).status).toBe(503);
    await new Promise((r) => setTimeout(r, 350));
    const c = await s.sse(1);
    expect(c.res.status).toBe(200);
    c.cerrar();
  });

  it('el corte es idempotente: sin clientes o repetido responde 200', async () => {
    const s = await arrancar();
    expect((await s.admin('corte')).status).toBe(200);
    expect((await s.admin('corte')).status).toBe(200);
  });
});

describe('POST /generar', () => {
  const generar = (base: string, cliente: number | null, headers: Record<string, string> = {}) =>
    fetch(`${base}/generar`, {
      method: 'POST',
      headers: { ...(cliente === null ? {} : { 'x-cliente': cid(cliente) }), ...headers },
    });

  it('transmite el texto como eventos token y termina con fin', async () => {
    const s = await arrancar({ retardoTokenMs: 1 });
    const r = await generar(s.base, 1);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('text/event-stream');
    const cuerpo = await r.text();
    expect(cuerpo).toContain('event: token');
    expect(cuerpo.trimEnd().endsWith('event: fin\ndata: {}')).toBe(true);
  });

  it('rechaza sin X-Cliente (400), con otro Origin (403) y un segundo flujo del mismo cliente (429)', async () => {
    const s = await arrancar({ retardoTokenMs: 30 });
    expect((await generar(s.base, null)).status).toBe(400);
    expect((await generar(s.base, 1, { origin: 'https://evil.test' })).status).toBe(403);
    const primero = await generar(s.base, 1);
    expect(primero.status).toBe(200);
    expect((await generar(s.base, 1)).status).toBe(429);
    await primero.body?.cancel();
  });

  it('limita los flujos simultáneos por IP aunque cambie el identificador de cliente', async () => {
    const s = await arrancar({ retardoTokenMs: 30, trustProxy: true, maxGenerarPorIp: 1 });
    const ip = { 'x-forwarded-for': '7.7.7.7' };
    const primero = await generar(s.base, 1, ip);
    expect(primero.status).toBe(200);
    expect((await generar(s.base, 2, ip)).status).toBe(429);
    expect((await generar(s.base, 3, { 'x-forwarded-for': '8.8.8.8' })).status).toBe(200);
    await primero.body?.cancel();
  });

  it('permite generar otra vez cuando el cliente cancela el anterior', async () => {
    const s = await arrancar({ retardoTokenMs: 30 });
    const primero = await generar(s.base, 1);
    await primero.body?.cancel();
    await esperar(async () => expect((await generar(s.base, 1).then(async (r) => { await r.body?.cancel(); return r.status; }))).toBe(200));
  });
});

describe('páginas', () => {
  const paginas = (c: { eventos: Array<{ evento: string; data: unknown }> }) =>
    c.eventos.filter((e) => e.evento === 'pagina').map((e) => (e.data as { pagina: string }).pagina);

  it('el estado inicial lleva la página actual', async () => {
    const s = await arrancar();
    const c = await s.sse(1);
    await esperar(() => expect(nombres(c)).toContain('estado'));
    expect(c.eventos.find((e) => e.evento === 'estado')?.data).toMatchObject({ pagina: 'entrada' });
    c.cerrar();
  });

  it('cambiar de página llega a todos como evento con id y por nombre o por siguiente/anterior', async () => {
    const s = await arrancar();
    const a = await s.sse(1);
    const b = await s.sse(2);
    expect(JSON.parse((await s.admin('pagina', { pagina: 'actividad' })).texto)).toEqual({ pagina: 'actividad' });
    expect(JSON.parse((await s.admin('pagina', { accion: 'siguiente' })).texto)).toEqual({ pagina: 'votacion' });
    expect(JSON.parse((await s.admin('pagina', { accion: 'anterior' })).texto)).toEqual({ pagina: 'actividad' });
    await esperar(() => expect(paginas(a)).toEqual(['actividad', 'votacion', 'actividad']));
    expect(paginas(b)).toEqual(['actividad', 'votacion', 'actividad']);
    expect(a.eventos.filter((e) => e.evento === 'pagina').every((e) => e.id !== undefined)).toBe(true);
    a.cerrar(); b.cerrar();
  });

  it('un cliente que llega tarde o vuelve tras un corte aterriza en la página actual', async () => {
    const s = await arrancar();
    const c1 = await s.sse(1);
    await s.admin('pagina', { pagina: 'difusion' });
    await esperar(() => expect(paginas(c1)).toEqual(['difusion']));
    const ultimo = c1.eventos.filter((e) => e.evento === 'pagina').at(-1)?.id as string;
    c1.cerrar();
    await s.admin('pagina', { pagina: 'votacion' });
    await s.admin('pagina', { pagina: 'texto' });
    const vuelve = await s.sse(1, ultimo);
    await esperar(() => expect(nombres(vuelve)).toContain('estado'));
    expect(paginas(vuelve)).toEqual(['votacion', 'texto']);
    expect(vuelve.eventos.find((e) => e.evento === 'estado')?.data).toMatchObject({ pagina: 'texto' });
    const nuevo = await s.sse(9);
    await esperar(() => expect(nombres(nuevo)).toContain('estado'));
    expect(nuevo.eventos.find((e) => e.evento === 'estado')?.data).toMatchObject({ pagina: 'texto' });
    vuelve.cerrar(); nuevo.cerrar();
  });

  it('rechaza páginas inválidas con 400 sin emitir nada, y reset vuelve a la primera', async () => {
    const s = await arrancar();
    const c = await s.sse(1);
    expect((await s.admin('pagina', { pagina: 'otra' })).status).toBe(400);
    expect((await s.admin('pagina', {})).status).toBe(400);
    await s.admin('pagina', { pagina: 'texto' });
    await s.admin('reset');
    await esperar(() => expect(c.eventos.at(-1)).toMatchObject({ evento: 'estado', data: { pagina: 'entrada' } }));
    c.cerrar();
  });
});

describe('stats solo con actividad (el evento por segundo era ruido)', () => {
  const stats = (c: { eventos: Array<{ evento: string }> }) => c.eventos.filter((e) => e.evento === 'stats').length;

  it('en reposo calla; con reacciones emite y cierra con un segundo a cero; luego vuelve a callar', async () => {
    const s = await arrancar({ statsMs: 50 });
    const c = await s.sse(1);
    await esperar(() => expect(nombres(c)).toContain('estado'));
    await new Promise((r) => setTimeout(r, 400));
    expect(stats(c)).toBeLessThanOrEqual(1); // como mucho el cambio de asistentes (0 → 1)

    await s.publico('/reaccion', 1, { tipo: 'aplauso' });
    await esperar(() =>
      expect(c.eventos.some((e) => e.evento === 'stats' && (e.data as { reacciones: { aplauso: number } }).reacciones.aplauso >= 1)).toBe(true),
    );
    await esperar(() => expect(c.eventos.at(-1)).toMatchObject({ evento: 'stats', data: { reacciones: { aplauso: 0 } } }));
    const tras = stats(c);
    await new Promise((r) => setTimeout(r, 400));
    expect(stats(c)).toBe(tras);
    c.cerrar();
  });

  it('un cambio en el número de asistentes sí se emite', async () => {
    const s = await arrancar({ statsMs: 50 });
    const a = await s.sse(1);
    await esperar(() => expect(nombres(a)).toContain('estado'));
    await new Promise((r) => setTimeout(r, 200));
    const antes = stats(a);
    const b = await s.sse(2);
    await esperar(() => expect(a.eventos.at(-1)).toMatchObject({ evento: 'stats', data: { clientes: 2 } }));
    expect(stats(a)).toBeGreaterThan(antes);
    a.cerrar(); b.cerrar();
  });
});

describe('salud, estáticos y cabeceras', () => {
  it('GET /api/health responde 200 y no lleva cabeceras CORS', async () => {
    const s = await arrancar();
    const r = await pedir(s.base, '/api/health');
    expect(r.status).toBe(200);
    expect(Object.keys(r.headers).some((h) => h.startsWith('access-control-'))).toBe(false);
  });

  it('sirve el cliente compilado, hace fallback a index.html y bloquea el recorrido de directorios', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sse-talk-'));
    writeFileSync(join(dir, 'index.html'), '<html>SPA-MARCA</html>');
    mkdirSync(join(dir, 'demo'));
    mkdirSync(join(dir, 'demo', 'assets'));
    writeFileSync(join(dir, 'demo', 'index.html'), '<html>DEMO-MARCA</html>');
    writeFileSync(join(dir, 'demo', 'assets', 'app.js'), 'console.log(2)');
    mkdirSync(join(dir, 'slides'));
    writeFileSync(join(dir, 'slides', 'index.html'), '<html>SLIDES-MARCA</html>');
    mkdirSync(join(dir, 'assets'));
    writeFileSync(join(dir, 'assets', 'app.js'), 'console.log(1)');
    const s = await arrancar({ staticDir: dir });
    expect((await pedir(s.base, '/')).texto).toContain('SPA-MARCA');
    expect((await pedir(s.base, '/ruta/desconocida')).texto).toContain('SPA-MARCA');
    // la demo vive en /demo/, con sus recursos de larga caché; la raíz sigue siendo el deck
    for (const ruta of ['/demo/', '/demo']) expect((await pedir(s.base, ruta)).texto).toContain('DEMO-MARCA');
    const jsDemo = await pedir(s.base, '/demo/assets/app.js');
    expect(jsDemo.status).toBe(200);
    expect(String(jsDemo.headers['cache-control'])).toContain('immutable');
    expect(String((await pedir(s.base, '/demo/')).headers['cache-control'])).not.toContain('immutable');
    // un directorio sirve su index.html (las diapositivas), con o sin barra final
    for (const ruta of ['/slides/', '/slides', '/slides/index.html']) {
      expect((await pedir(s.base, ruta)).texto).toContain('SLIDES-MARCA');
    }
    const js = await pedir(s.base, '/assets/app.js');
    expect(js.headers['content-type']).toMatch(/javascript/);
    expect((await pedir(s.base, '/../etc/passwd')).status).toBe(404);
    expect((await pedir(s.base, '/%2e%2e/etc/passwd')).status).toBe(404);
    expect((await pedir(s.base, '/assets/%2e%2e/%2e%2e/etc/passwd')).status).toBe(404);
  });

  it('una ruta inexistente de la API responde 404 y un método erróneo 405', async () => {
    const s = await arrancar();
    expect((await pedir(s.base, '/api/nada')).status).toBe(404);
    expect((await pedir(s.base, '/admin/mensaje')).status).toBe(405);
  });
});
