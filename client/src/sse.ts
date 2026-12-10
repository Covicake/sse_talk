export type BloqueSSE = { evento: string; data: string };

/** Parser incremental de un flujo SSE leído con fetch: acepta trozos partidos en cualquier punto. */
export function crearParser(): (trozo: string) => BloqueSSE[] {
  let resto = '';
  return (trozo) => {
    resto += trozo;
    const salida: BloqueSSE[] = [];
    let i: number;
    while ((i = resto.indexOf('\n\n')) >= 0) {
      const bloque = resto.slice(0, i);
      resto = resto.slice(i + 2);
      let evento = 'message';
      const datos: string[] = [];
      for (const linea of bloque.split('\n')) {
        if (linea.startsWith(':')) continue;
        const dosPuntos = linea.indexOf(':');
        if (dosPuntos < 0) continue;
        const campo = linea.slice(0, dosPuntos);
        const valor = linea.slice(dosPuntos + 1).replace(/^ /, '');
        if (campo === 'event') evento = valor;
        else if (campo === 'data') datos.push(valor);
      }
      if (datos.length > 0) salida.push({ evento, data: datos.join('\n') });
    }
    return salida;
  };
}
