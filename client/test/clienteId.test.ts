import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('obtenerClienteId', () => {
  it('devuelve siempre el mismo identificador y es válido', async () => {
    const { obtenerClienteId } = await import('../src/clienteId.ts');
    const a = obtenerClienteId();
    expect(obtenerClienteId()).toBe(a);
    expect(a).toMatch(/^[a-z0-9]{8,32}$/);
  });

  it('lo conserva entre cargas del módulo mediante localStorage', async () => {
    const a = (await import('../src/clienteId.ts')).obtenerClienteId();
    vi.resetModules();
    const b = (await import('../src/clienteId.ts')).obtenerClienteId();
    expect(b).toBe(a);
  });

  it('si localStorage lanza al leer o escribir, devuelve igualmente un id estable', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('bloqueado');
      },
    });
    const { obtenerClienteId } = await import('../src/clienteId.ts');
    const a = obtenerClienteId();
    expect(a).toMatch(/^[a-z0-9]{8,32}$/);
    expect(obtenerClienteId()).toBe(a);
  });
});
