import { describe, expect, it } from 'vitest';
import { aHash, anterior, desdeHash, esModoAsistente, irA, siguiente } from '../src/nav.ts';

// Diapositivas con 0, 2, 0 y 1 pasos.
const pasos = [0, 2, 0, 1] as const;

describe('siguiente', () => {
  it('avanza los pasos de la diapositiva antes de pasar a la siguiente', () => {
    expect(siguiente({ slide: 1, paso: 0 }, pasos)).toEqual({ slide: 1, paso: 1 });
    expect(siguiente({ slide: 1, paso: 1 }, pasos)).toEqual({ slide: 1, paso: 2 });
    expect(siguiente({ slide: 1, paso: 2 }, pasos)).toEqual({ slide: 2, paso: 0 });
  });
  it('una diapositiva sin pasos salta a la siguiente', () => {
    expect(siguiente({ slide: 0, paso: 0 }, pasos)).toEqual({ slide: 1, paso: 0 });
  });
  it('en el último paso de la última diapositiva se queda donde está', () => {
    expect(siguiente({ slide: 3, paso: 1 }, pasos)).toEqual({ slide: 3, paso: 1 });
  });
});

describe('anterior', () => {
  it('retrocede un paso dentro de la diapositiva', () => {
    expect(anterior({ slide: 1, paso: 2 }, pasos)).toEqual({ slide: 1, paso: 1 });
  });
  it('desde el primer paso vuelve a la diapositiva anterior con todo ya visible', () => {
    expect(anterior({ slide: 1, paso: 0 }, pasos)).toEqual({ slide: 0, paso: 0 });
    expect(anterior({ slide: 2, paso: 0 }, pasos)).toEqual({ slide: 1, paso: 2 });
    expect(anterior({ slide: 3, paso: 0 }, pasos)).toEqual({ slide: 2, paso: 0 });
  });
  it('en la primera diapositiva sin pasos se queda', () => {
    expect(anterior({ slide: 0, paso: 0 }, pasos)).toEqual({ slide: 0, paso: 0 });
  });
});

describe('irA', () => {
  it('va al principio de una diapositiva y recorta al rango', () => {
    expect(irA(2, pasos)).toEqual({ slide: 2, paso: 0 });
    expect(irA(-5, pasos)).toEqual({ slide: 0, paso: 0 });
    expect(irA(99, pasos)).toEqual({ slide: 3, paso: 0 });
  });
});

describe('hash', () => {
  it('aHash numera las diapositivas desde 1 y añade el paso si lo hay', () => {
    expect(aHash({ slide: 0, paso: 0 })).toBe('#1');
    expect(aHash({ slide: 1, paso: 2 })).toBe('#2.2');
  });
  it('desdeHash es la inversa y tolera basura', () => {
    expect(desdeHash('#2.2', pasos)).toEqual({ slide: 1, paso: 2 });
    expect(desdeHash('#4', pasos)).toEqual({ slide: 3, paso: 0 });
    expect(desdeHash('#2.9', pasos)).toEqual({ slide: 1, paso: 2 });
    expect(desdeHash('#99', pasos)).toEqual({ slide: 3, paso: 0 });
    expect(desdeHash('', pasos)).toEqual({ slide: 0, paso: 0 });
    expect(desdeHash('#x.y', pasos)).toEqual({ slide: 0, paso: 0 });
    expect(desdeHash('#0', pasos)).toEqual({ slide: 0, paso: 0 });
  });
});

describe('esModoAsistente', () => {
  it('solo #demo activa el modo asistente (el QR apunta ahí)', () => {
    expect(esModoAsistente('#demo')).toBe(true);
    expect(esModoAsistente('')).toBe(false);
    expect(esModoAsistente('#12.2')).toBe(false);
    expect(esModoAsistente('#demo2')).toBe(false);
    expect(esModoAsistente('#DEMO')).toBe(false);
  });
});
