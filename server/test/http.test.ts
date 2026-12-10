import { Readable } from 'node:stream';
import type { IncomingMessage } from 'node:http';
import { describe, expect, it } from 'vitest';
import { ErrorHttp, ipDelCliente, leerCuerpoJson, tokenValido } from '../src/http.ts';

const peticion = (trozos: string[], headers: Record<string, string> = {}) =>
  Object.assign(Readable.from(trozos.map((t) => Buffer.from(t))), {
    headers,
    socket: { remoteAddress: '10.0.0.1' },
  }) as unknown as IncomingMessage;

describe('tokenValido', () => {
  it('acepta solo el Bearer correcto', () => {
    expect(tokenValido('Bearer s3cret', 's3cret')).toBe(true);
    expect(tokenValido('Bearer otro', 's3cret')).toBe(false);
    expect(tokenValido('Bearer s3cret-mas-largo', 's3cret')).toBe(false);
    expect(tokenValido('s3cret', 's3cret')).toBe(false);
    expect(tokenValido(undefined, 's3cret')).toBe(false);
  });
});

describe('ipDelCliente', () => {
  it('con proxy de confianza usa la última entrada de X-Forwarded-For', () => {
    const req = peticion([], { 'x-forwarded-for': '1.1.1.1, 2.2.2.2' });
    expect(ipDelCliente(req, true)).toBe('2.2.2.2');
  });
  it('sin proxy de confianza ignora la cabecera', () => {
    const req = peticion([], { 'x-forwarded-for': '1.1.1.1' });
    expect(ipDelCliente(req, false)).toBe('10.0.0.1');
  });
});

describe('leerCuerpoJson', () => {
  it('parsea un JSON válido', async () => {
    expect(await leerCuerpoJson(peticion(['{"a":', '1}']), 1024)).toEqual({ a: 1 });
  });
  it('devuelve undefined con cuerpo vacío', async () => {
    expect(await leerCuerpoJson(peticion([]), 1024)).toBeUndefined();
  });
  it('rechaza con 413 un cuerpo mayor que el máximo', async () => {
    await expect(leerCuerpoJson(peticion(['x'.repeat(2000)]), 1024)).rejects.toMatchObject({ status: 413 });
  });
  it('rechaza con 400 un JSON roto', async () => {
    const error = await leerCuerpoJson(peticion(['{roto']), 1024).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorHttp);
    expect((error as ErrorHttp).status).toBe(400);
  });
});
