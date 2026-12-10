import { describe, expect, it } from 'vitest';
import { cargarConfig } from '../src/config.ts';

describe('cargarConfig', () => {
  it('exige ADMIN_TOKEN', () => {
    expect(() => cargarConfig({})).toThrow('ADMIN_TOKEN');
  });

  it('por defecto admite 300 conexiones por IP (una oficina entera tras una NAT) y 500 en total', () => {
    const cfg = cargarConfig({ ADMIN_TOKEN: 'x' });
    expect(cfg.maxPorIp).toBe(300);
    expect(cfg.maxConexiones).toBe(500);
    expect(cfg.port).toBe(8080);
    expect(cfg.trustProxy).toBe(false);
  });

  it('lee las variables de entorno e ignora valores no numéricos', () => {
    const cfg = cargarConfig({
      ADMIN_TOKEN: 'x', PORT: '9000', MAX_POR_IP: '50', MAX_CONEXIONES: 'muchas',
      TRUST_PROXY: 'true', PUBLIC_ORIGIN: 'https://sse.covicake.com', STATIC_DIR: '/app/web',
    });
    expect(cfg).toMatchObject({
      port: 9000, maxPorIp: 50, maxConexiones: 500, trustProxy: true,
      publicOrigin: 'https://sse.covicake.com', staticDir: '/app/web',
    });
  });
});
