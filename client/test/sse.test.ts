import { describe, expect, it } from 'vitest';
import { crearParser } from '../src/sse.ts';

describe('crearParser', () => {
  it('separa varios eventos de un mismo trozo', () => {
    const p = crearParser();
    expect(p('event: token\ndata: {"texto":"a"}\n\nevent: fin\ndata: {}\n\n')).toEqual([
      { evento: 'token', data: '{"texto":"a"}' },
      { evento: 'fin', data: '{}' },
    ]);
  });

  it('une un evento partido entre trozos', () => {
    const p = crearParser();
    expect(p('event: tok')).toEqual([]);
    expect(p('en\ndata: {"texto":')).toEqual([]);
    expect(p('"b"}\n\n')).toEqual([{ evento: 'token', data: '{"texto":"b"}' }]);
  });

  it('ignora comentarios y bloques sin data, y usa message por defecto', () => {
    const p = crearParser();
    expect(p(': ping\n\nretry: 3000\n\ndata: x\n\n')).toEqual([{ evento: 'message', data: 'x' }]);
  });
});
