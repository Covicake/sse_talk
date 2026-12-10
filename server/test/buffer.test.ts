import { describe, expect, it } from 'vitest';
import { BufferReplay } from '../src/buffer.ts';

describe('BufferReplay', () => {
  it('numera los eventos desde 1 de uno en uno', () => {
    const b = new BufferReplay();
    expect(b.anadir('mensaje', { texto: 'a' }).id).toBe(1);
    expect(b.anadir('mensaje', { texto: 'b' }).id).toBe(2);
    expect(b.ultimoId).toBe(2);
  });

  it('guarda el evento ya formateado con su id', () => {
    const b = new BufferReplay();
    const r = b.anadir('mensaje', { texto: 'hola' });
    expect(r.texto).toBe('id: 1\nevent: mensaje\ndata: {"texto":"hola"}\n\n');
  });

  it('descarta los más antiguos al superar la capacidad', () => {
    const b = new BufferReplay(3);
    for (let i = 0; i < 5; i++) b.anadir('mensaje', { i });
    expect(b.desde(0).map((r) => r.id)).toEqual([3, 4, 5]);
  });

  it('desde(id) devuelve solo los posteriores, en orden', () => {
    const b = new BufferReplay(3);
    for (let i = 0; i < 5; i++) b.anadir('mensaje', { i });
    expect(b.desde(4).map((r) => r.id)).toEqual([5]);
    expect(b.desde(99)).toEqual([]);
  });

  it('vaciar no hace retroceder los ids', () => {
    const b = new BufferReplay();
    b.anadir('mensaje', {});
    b.anadir('mensaje', {});
    b.vaciar();
    expect(b.desde(0)).toEqual([]);
    expect(b.anadir('mensaje', {}).id).toBe(3);
  });
});
