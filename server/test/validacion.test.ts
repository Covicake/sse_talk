import { describe, expect, it } from 'vitest';
import {
  validarClienteId,
  validarCorte,
  validarMensaje,
  validarPagina,
  validarReaccion,
  validarVotacion,
  validarVoto,
} from '../src/validacion.ts';

describe('validarReaccion', () => {
  it.each([
    [{ tipo: 'aplauso' }, 'aplauso'],
    [{ tipo: 'risa' }, 'risa'],
    [{ tipo: 'otra' }, null],
    [{ tipo: 42 }, null],
    [{}, null],
    [null, null],
    [undefined, null],
    ['aplauso', null],
    [[], null],
  ])('%j → %j', (entrada, esperado) => {
    expect(validarReaccion(entrada)).toBe(esperado);
  });
});

describe('validarVoto', () => {
  it.each([
    [{ opcion: 0 }, 0],
    [{ opcion: 2 }, 2],
    [{ opcion: 1.5 }, null],
    [{ opcion: '1' }, null],
    [{ opcion: -1 }, null],
    [{}, null],
    [null, null],
  ])('%j → %j', (entrada, esperado) => {
    expect(validarVoto(entrada)).toBe(esperado);
  });
});

describe('validarMensaje', () => {
  it('acepta un texto y lo recorta', () => {
    expect(validarMensaje({ texto: '  hola  ' })).toBe('hola');
  });
  it('rechaza vacío, solo espacios, demasiado largo y tipos erróneos', () => {
    expect(validarMensaje({ texto: '' })).toBeNull();
    expect(validarMensaje({ texto: '   ' })).toBeNull();
    expect(validarMensaje({ texto: 'a'.repeat(281) })).toBeNull();
    expect(validarMensaje({ texto: 'a'.repeat(280) })).toBe('a'.repeat(280));
    expect(validarMensaje({ texto: 5 })).toBeNull();
    expect(validarMensaje(null)).toBeNull();
  });
});

describe('validarVotacion', () => {
  it('acepta de 2 a 6 opciones', () => {
    expect(validarVotacion({ pregunta: '¿Y?', opciones: ['a', 'b'] })).toEqual({ pregunta: '¿Y?', opciones: ['a', 'b'] });
    expect(validarVotacion({ pregunta: 'p', opciones: ['a', 'b', 'c', 'd', 'e', 'f'] })).not.toBeNull();
  });
  it('rechaza 1 o 7 opciones, opciones vacías o largas, y pregunta inválida', () => {
    expect(validarVotacion({ pregunta: 'p', opciones: ['a'] })).toBeNull();
    expect(validarVotacion({ pregunta: 'p', opciones: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] })).toBeNull();
    expect(validarVotacion({ pregunta: 'p', opciones: ['a', ''] })).toBeNull();
    expect(validarVotacion({ pregunta: 'p', opciones: ['a', 'b'.repeat(81)] })).toBeNull();
    expect(validarVotacion({ pregunta: '', opciones: ['a', 'b'] })).toBeNull();
    expect(validarVotacion({ pregunta: 'p'.repeat(201), opciones: ['a', 'b'] })).toBeNull();
    expect(validarVotacion({ pregunta: 'p', opciones: 'ab' })).toBeNull();
    expect(validarVotacion(null)).toBeNull();
  });
});

describe('validarCorte', () => {
  it('devuelve los valores por defecto con un cuerpo vacío', () => {
    expect(validarCorte({})).toEqual({ retryMs: 8000, modo: 'cerrar', duracionMs: 15000 });
    expect(validarCorte(undefined)).toEqual({ retryMs: 8000, modo: 'cerrar', duracionMs: 15000 });
  });
  it('acepta valores dentro de rango', () => {
    expect(validarCorte({ retryMs: 1000, modo: '503', duracionMs: 0 })).toEqual({ retryMs: 1000, modo: '503', duracionMs: 0 });
  });
  it('rechaza valores fuera de rango o de tipo erróneo', () => {
    expect(validarCorte({ retryMs: 500 })).toBeNull();
    expect(validarCorte({ retryMs: 100000 })).toBeNull();
    expect(validarCorte({ modo: 'otro' })).toBeNull();
    expect(validarCorte({ duracionMs: 60001 })).toBeNull();
    expect(validarCorte({ duracionMs: -1 })).toBeNull();
    expect(validarCorte('x')).toBeNull();
  });
});

describe('validarClienteId', () => {
  it('exige de 8 a 32 caracteres alfanuméricos en minúsculas', () => {
    expect(validarClienteId('abc')).toBeNull();
    expect(validarClienteId('a'.repeat(16))).toBe('a'.repeat(16));
    expect(validarClienteId('A'.repeat(16))).toBeNull();
    expect(validarClienteId('a'.repeat(33))).toBeNull();
    expect(validarClienteId('abc def!')).toBeNull();
    expect(validarClienteId(undefined)).toBeNull();
    expect(validarClienteId(123456789)).toBeNull();
  });
});

describe('validarPagina', () => {
  it('acepta una página concreta o una acción siguiente/anterior', () => {
    expect(validarPagina({ pagina: 'actividad' })).toEqual({ pagina: 'actividad' });
    expect(validarPagina({ accion: 'siguiente' })).toEqual({ accion: 'siguiente' });
    expect(validarPagina({ accion: 'anterior' })).toEqual({ accion: 'anterior' });
  });
  it('rechaza páginas o acciones desconocidas, cuerpos vacíos y tipos erróneos', () => {
    expect(validarPagina({ pagina: 'otra' })).toBeNull();
    expect(validarPagina({ accion: 'saltar' })).toBeNull();
    expect(validarPagina({})).toBeNull();
    expect(validarPagina({ pagina: 3 })).toBeNull();
    expect(validarPagina(null)).toBeNull();
    expect(validarPagina(undefined)).toBeNull();
    expect(validarPagina('actividad')).toBeNull();
  });
});
