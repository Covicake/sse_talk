import { describe, expect, it } from 'vitest';
import { rutaSuave } from '../src/componentes/curva.ts';

const numeros = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

describe('rutaSuave', () => {
  it('devuelve vacío sin puntos y solo un M con uno', () => {
    expect(rutaSuave([])).toBe('');
    expect(rutaSuave([[5, 7]])).toBe('M5.00,7.00');
  });

  it('con n puntos genera M y n-1 tramos cúbicos que pasan por los puntos', () => {
    const d = rutaSuave([[0, 0], [10, 5], [20, 3], [30, 8]]);
    expect(d.startsWith('M0.00,0.00')).toBe(true);
    expect((d.match(/C/g) ?? []).length).toBe(3);
    expect(d.endsWith('30.00,8.00')).toBe(true);
  });

  it('no se pasa de los valores de los datos (curva monótona, sin picos fantasma bajo cero)', () => {
    const d = rutaSuave([[0, 0], [10, 0], [20, 10], [30, 0], [40, 0]]);
    const ys = numeros(d).filter((_, i) => i % 2 === 1);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(10);
  });

  it('con datos planos no inventa variaciones ni NaN', () => {
    const d = rutaSuave([[0, 4], [10, 4], [20, 4]]);
    expect(d).not.toContain('NaN');
    expect(new Set(numeros(d).filter((_, i) => i % 2 === 1))).toEqual(new Set([4]));
  });

  it('con x repetidas no divide por cero', () => {
    expect(rutaSuave([[0, 1], [0, 2], [5, 3]])).not.toMatch(/NaN|Infinity/);
  });
});
