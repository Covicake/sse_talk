const CLAVE = 'sse-talk-cliente';
const VALIDO = /^[a-z0-9]{8,32}$/;
let enMemoria: string | undefined;

function generar(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Identificador anónimo y estable de este navegador; sobrevive a recargas si localStorage funciona. */
export function obtenerClienteId(): string {
  if (enMemoria) return enMemoria;
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado && VALIDO.test(guardado)) return (enMemoria = guardado);
  } catch {
    // localStorage bloqueado: seguimos solo en memoria
  }
  enMemoria = generar();
  try {
    localStorage.setItem(CLAVE, enMemoria);
  } catch {
    // idem
  }
  return enMemoria;
}
