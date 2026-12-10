import { afterEach, describe, expect, it, vi } from 'vitest';
import { enviarReaccion, enviarVoto, generarTexto } from '../src/api.ts';
import { obtenerClienteId } from '../src/clienteId.ts';

afterEach(() => vi.unstubAllGlobals());

const simular = (status: number) => {
  const f = vi.fn(async () => new Response(null, { status }));
  vi.stubGlobal('fetch', f);
  return f;
};

describe('api', () => {
  it('enviarReaccion hace POST /reaccion con X-Cliente y el tipo', async () => {
    const f = simular(204);
    await enviarReaccion('aplauso');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/reaccion');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['X-Cliente']).toBe(obtenerClienteId());
    expect(JSON.parse(init.body as string)).toEqual({ tipo: 'aplauso' });
  });

  it('enviarReaccion no lanza si el servidor limita o la red falla', async () => {
    simular(429);
    await expect(enviarReaccion('risa')).resolves.toBeUndefined();
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('red'))));
    await expect(enviarReaccion('risa')).resolves.toBeUndefined();
  });

  it('enviarVoto distingue aceptado de rechazado', async () => {
    simular(204);
    expect(await enviarVoto(1)).toBe('ok');
    simular(409);
    expect(await enviarVoto(1)).toBe('rechazado');
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('red'))));
    expect(await enviarVoto(1)).toBe('rechazado');
  });

  it('generarTexto lee los eventos token hasta fin, con X-Cliente y el cuerpo en trozos arbitrarios', async () => {
    const codificador = new TextEncoder();
    const trozos = ['event: token\ndata: {"texto":"Ho', 'la "}\n\nevent: token\ndata: {"texto":"mundo"}\n\n', 'event: fin\ndata: {}\n\n'];
    const f = vi.fn(
      async () =>
        new Response(
          new ReadableStream({
            start(c) {
              trozos.forEach((t) => c.enqueue(codificador.encode(t)));
              c.close();
            },
          }),
          { status: 200 },
        ),
    );
    vi.stubGlobal('fetch', f);
    const tokens: string[] = [];
    const vistos: Array<[string, unknown]> = [];
    await generarTexto((t) => tokens.push(t), new AbortController().signal, (e, d) => vistos.push([e, d]));
    expect(tokens).toEqual(['Hola ', 'mundo']);
    expect(vistos).toEqual([
      ['token', { texto: 'Hola ' }],
      ['token', { texto: 'mundo' }],
      ['fin', {}],
    ]);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/generar');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['X-Cliente']).toBe(obtenerClienteId());
  });

  it('generarTexto lanza si el servidor responde con error', async () => {
    simular(429);
    await expect(generarTexto(() => {}, new AbortController().signal)).rejects.toThrow('HTTP 429');
  });
});
