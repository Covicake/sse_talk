import { describe, expect, it } from 'vitest';
import type { Stats } from '@sse-talk/shared';
import { estadoInicial, reducir } from '../src/store/reductor.ts';

const stat = (t: number, clientes = 1): Stats => ({
  t,
  reacciones: { aplauso: 0, corazon: 0, mente: 0, risa: 0 },
  clientes,
});
const evento = (nombre: string, data: unknown, id?: number) =>
  ({ tipo: 'evento', evento: nombre, data, ...(id !== undefined ? { id } : {}) }) as const;

describe('reducir', () => {
  it('estado reemplaza clientes, votación, totales e historial', () => {
    const votacion = { pregunta: 'p', opciones: ['a', 'b'], abierta: true };
    const s = reducir(estadoInicial, evento('estado', { clientes: 3, votacion, totales: [1, 2], historial: [stat(1), stat(2)] }));
    expect(s).toMatchObject({ clientes: 3, votacion, totales: [1, 2] });
    expect(s.historial).toHaveLength(2);
  });

  it('stats añade al historial, lo recorta a 60 y actualiza clientes', () => {
    let s = estadoInicial;
    for (let i = 0; i < 65; i++) s = reducir(s, evento('stats', stat(i, 7)));
    expect(s.historial).toHaveLength(60);
    expect(s.historial[0]?.t).toBe(5);
    expect(s.clientes).toBe(7);
  });

  it('mensaje fija el último mensaje y ignora ids repetidos o anteriores', () => {
    let s = reducir(estadoInicial, evento('mensaje', { texto: 'cinco' }, 5));
    expect(s.ultimoMensaje).toEqual({ id: 5, texto: 'cinco' });
    const igual = reducir(s, evento('mensaje', { texto: 'repetido' }, 5));
    expect(igual).toBe(s);
    const anterior = reducir(s, evento('mensaje', { texto: 'viejo' }, 3));
    expect(anterior).toBe(s);
    s = reducir(s, evento('mensaje', { texto: 'seis' }, 6));
    expect(s.ultimoMensaje?.texto).toBe('seis');
  });

  it('votos reemplaza los totales y aplicarlo dos veces da el mismo resultado', () => {
    const una = reducir(estadoInicial, evento('votos', { totales: [2, 5] }, 9));
    const dos = reducir(una, evento('votos', { totales: [2, 5] }, 9));
    expect(dos.totales).toEqual([2, 5]);
    expect(dos).toEqual(una);
  });

  it('votacion fija la votación y pone los totales a cero', () => {
    const base = { ...estadoInicial, totales: [4, 4, 4] };
    const s = reducir(base, evento('votacion', { pregunta: 'p', opciones: ['a', 'b'], abierta: true }, 2));
    expect(s.votacion?.opciones).toEqual(['a', 'b']);
    expect(s.totales).toEqual([0, 0]);
  });

  it('cerrar la votación conserva los totales', () => {
    const abierta = { ...estadoInicial, votacion: { pregunta: 'p', opciones: ['a', 'b'], abierta: true }, totales: [3, 1] };
    const s = reducir(abierta, evento('votacion', { pregunta: 'p', opciones: ['a', 'b'], abierta: false }, 4));
    expect(s.votacion?.abierta).toBe(false);
    expect(s.totales).toEqual([3, 1]);
  });

  it('un evento desconocido o con datos malformados devuelve el mismo estado', () => {
    expect(reducir(estadoInicial, evento('otro', {}))).toBe(estadoInicial);
    expect(reducir(estadoInicial, evento('stats', null))).toBe(estadoInicial);
    expect(reducir(estadoInicial, evento('votos', { totales: 'x' }))).toBe(estadoInicial);
  });

  it('un cambio de época (reinicio del servidor) reinicia el último mensaje para aceptar los ids nuevos', () => {
    const base = { clientes: 1, votacion: null, totales: [], historial: [] };
    let s = reducir(estadoInicial, evento('estado', { ...base, epoca: 1 }));
    s = reducir(s, evento('mensaje', { texto: 'doce' }, 12));
    s = reducir(s, evento('estado', { ...base, epoca: 2 }));
    expect(s.ultimoMensaje).toBeNull();
    s = reducir(s, evento('mensaje', { texto: 'uno' }, 1));
    expect(s.ultimoMensaje?.texto).toBe('uno');
  });

  it('con la misma época el último mensaje se conserva', () => {
    const base = { clientes: 1, votacion: null, totales: [], historial: [], epoca: 7 };
    let s = reducir(estadoInicial, evento('estado', base));
    s = reducir(s, evento('mensaje', { texto: 'a' }, 3));
    s = reducir(s, evento('estado', base));
    expect(s.ultimoMensaje?.id).toBe(3);
  });

  it('estado y pagina fijan la página actual; una página desconocida se ignora', () => {
    const base = { clientes: 1, votacion: null, totales: [], historial: [] };
    let s = reducir(estadoInicial, evento('estado', { ...base, pagina: 'texto' }));
    expect(s.pagina).toBe('texto');
    s = reducir(s, evento('pagina', { pagina: 'votacion' }, 4));
    expect(s.pagina).toBe('votacion');
    expect(reducir(s, evento('pagina', { pagina: 'votacion' }, 4))).toEqual(s);
    expect(reducir(s, evento('pagina', { pagina: 'otra' }, 5))).toBe(s);
    expect(reducir(s, evento('estado', { ...base, pagina: 'otra' })).pagina).toBe('votacion');
    expect(estadoInicial.pagina).toBe('entrada');
  });

  it('tick añade un segundo a cero con los últimos asistentes conocidos y recorta a 60', () => {
    let s = reducir(estadoInicial, evento('stats', stat(1000, 4)));
    s = reducir(s, { tipo: 'tick', t: 2000 });
    expect(s.historial.at(-1)).toEqual({ t: 2000, clientes: 4, reacciones: { aplauso: 0, corazon: 0, mente: 0, risa: 0 } });
    for (let i = 0; i < 80; i++) s = reducir(s, { tipo: 'tick', t: 3000 + i * 1000 });
    expect(s.historial).toHaveLength(60);
  });

  it('tick sobre un historial vacío crea el primer segundo', () => {
    const s = reducir({ ...estadoInicial, clientes: 3 }, { tipo: 'tick', t: 500 });
    expect(s.historial).toEqual([{ t: 500, clientes: 3, reacciones: { aplauso: 0, corazon: 0, mente: 0, risa: 0 } }]);
  });

  it('la acción conexion cambia el estado de conexión', () => {
    expect(reducir(estadoInicial, { tipo: 'conexion', estado: 'abierto' }).conexion).toBe('abierto');
  });
});
