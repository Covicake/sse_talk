import { describe, expect, it } from 'vitest';
import { resaltar } from '../src/resaltar.ts';

describe('resaltar', () => {
  it('colorea palabras clave y números', () => {
    const h = resaltar('const x = 1;');
    expect(h).toContain('<span class="k">const</span>');
    expect(h).toContain('<span class="n">1</span>');
  });

  it('no confunde una palabra clave con parte de un identificador', () => {
    expect(resaltar('constante = formato')).not.toContain('class="k"');
  });

  it('escapa el HTML y marca los tipos', () => {
    const h = resaltar('const c = new Set<ServerResponse>();');
    expect(h).toContain('&lt;');
    expect(h).toContain('&gt;');
    expect(h).not.toContain('<ServerResponse>');
    expect(h).toContain('<span class="t">ServerResponse</span>');
  });

  it('colorea las cadenas, también las que llevan barras', () => {
    expect(resaltar("'text/event-stream'")).toBe('<span class="s">\'text/event-stream\'</span>');
  });

  it('en una plantilla colorea el texto y deja la interpolación en su color normal', () => {
    const h = resaltar('`id: ${e.id}`');
    expect(h).toContain('<span class="s">`id: </span>');
    expect(h).toContain('<span class="p">${e.id}</span>');
  });

  it('colorea el comentario hasta el final de la línea y escapa su contenido', () => {
    expect(resaltar('x // hola <b>')).toBe('x <span class="c">// hola &lt;b&gt;</span>');
  });

  it('marca los nombres de función y de método', () => {
    expect(resaltar('es.close();')).toContain('<span class="f">close</span>');
    expect(resaltar('formatearEvento(e)')).toContain('<span class="f">formatearEvento</span>');
  });

  it('no escapa dos veces y tolera la línea vacía', () => {
    expect(resaltar('a && b')).toBe('a &amp;&amp; b');
    expect(resaltar('')).toBe('');
  });
});
