import { describe, expect, it } from 'vitest';
import { LimiteTasa } from '../src/limites.ts';

describe('LimiteTasa', () => {
  it('permite hasta el máximo por segundo y por clave', () => {
    let t = 1000;
    const l = new LimiteTasa(3, () => t);
    expect([l.permitir('c1'), l.permitir('c1'), l.permitir('c1')]).toEqual([true, true, true]);
    expect(l.permitir('c1')).toBe(false);
    expect(l.permitir('c2')).toBe(true);
    t += 1000;
    expect(l.permitir('c1')).toBe(true);
  });
});
