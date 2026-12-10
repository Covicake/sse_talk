import { EventEmitter } from 'node:events';
import type { ServerResponse } from 'node:http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TEXTO_DEMO, transmitirTexto } from '../src/generar.ts';

class ResFalsa extends EventEmitter {
  escrito: string[] = [];
  cabeceras: Record<string, string> | undefined;
  terminada = false;
  writeHead(_estado: number, cabeceras: Record<string, string>) {
    this.cabeceras = cabeceras;
    return this;
  }
  write(chunk: string) {
    this.escrito.push(chunk);
    return true;
  }
  end() {
    this.terminada = true;
    this.emit('close');
  }
}
const como = (r: ResFalsa) => r as unknown as ServerResponse;
const eventos = (r: ResFalsa) =>
  r.escrito.map((b) => ({
    evento: /^event: (.*)$/m.exec(b)?.[1] ?? '',
    data: JSON.parse(/^data: (.*)$/m.exec(b)?.[1] ?? 'null') as { texto?: string },
  }));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('transmitirTexto', () => {
  it('emite los tokens en orden, termina con fin y cierra la respuesta', () => {
    const res = new ResFalsa();
    transmitirTexto(como(res), { retardoMs: 10 });
    vi.advanceTimersByTime(10_000);
    const evs = eventos(res);
    expect(evs.at(-1)?.evento).toBe('fin');
    const tokens = evs.filter((e) => e.evento === 'token');
    expect(tokens.map((t) => t.data.texto).join('')).toBe(TEXTO_DEMO);
    expect(res.terminada).toBe(true);
    expect(res.cabeceras?.['Content-Type']).toBe('text/event-stream');
  });

  it('deja de escribir y libera el temporizador cuando el cliente cierra', () => {
    const res = new ResFalsa();
    transmitirTexto(como(res), { retardoMs: 10 });
    vi.advanceTimersByTime(30);
    const antes = res.escrito.length;
    expect(antes).toBeGreaterThanOrEqual(3);
    res.emit('close');
    vi.advanceTimersByTime(10_000);
    expect(res.escrito).toHaveLength(antes);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('si write lanza una excepción, para sin propagar el error', () => {
    const res = new ResFalsa();
    res.write = () => {
      throw new Error('EPIPE');
    };
    transmitirTexto(como(res), { retardoMs: 10 });
    expect(() => vi.advanceTimersByTime(100)).not.toThrow();
    expect(vi.getTimerCount()).toBe(0);
  });
});
