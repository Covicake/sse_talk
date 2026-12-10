import { describe, expect, it } from 'vitest';
import { formatearComentario, formatearEvento, formatearRetry } from '../src/sse.ts';

describe('formatearEvento', () => {
  it('escribe id, event y data terminados en línea en blanco', () => {
    expect(formatearEvento({ evento: 'mensaje', data: { texto: 'hola' }, id: 7 })).toBe(
      'id: 7\nevent: mensaje\ndata: {"texto":"hola"}\n\n',
    );
  });

  it('omite la línea id cuando no hay id', () => {
    const salida = formatearEvento({ evento: 'stats', data: { t: 1 } });
    expect(salida).not.toMatch(/^id:/m);
    expect(salida).toBe('event: stats\ndata: {"t":1}\n\n');
  });

  it('mantiene los saltos de línea del contenido en una sola línea data', () => {
    const salida = formatearEvento({ evento: 'mensaje', data: { texto: 'a\nb' } });
    expect(salida.split('\n').filter((l) => l.startsWith('data:'))).toHaveLength(1);
  });
});

describe('formatearRetry y formatearComentario', () => {
  it('formatea retry', () => {
    expect(formatearRetry(3000)).toBe('retry: 3000\n\n');
  });
  it('formatea un comentario', () => {
    expect(formatearComentario('ping')).toBe(': ping\n\n');
  });
});
