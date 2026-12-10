import { PAGINAS, TIPOS_REACCION, type Pagina, type TipoReaccion } from '@sse-talk/shared';

const esObjeto = (b: unknown): b is Record<string, unknown> =>
  typeof b === 'object' && b !== null && !Array.isArray(b);

const textoEntre = (v: unknown, min: number, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t.length >= min && t.length <= max ? t : null;
};

export function validarReaccion(b: unknown): TipoReaccion | null {
  if (!esObjeto(b)) return null;
  const tipo = b['tipo'];
  return TIPOS_REACCION.find((t) => t === tipo) ?? null;
}

export function validarVoto(b: unknown): number | null {
  if (!esObjeto(b)) return null;
  const o = b['opcion'];
  return typeof o === 'number' && Number.isInteger(o) && o >= 0 ? o : null;
}

export function validarMensaje(b: unknown): string | null {
  return esObjeto(b) ? textoEntre(b['texto'], 1, 280) : null;
}

export function validarVotacion(b: unknown): { pregunta: string; opciones: string[] } | null {
  if (!esObjeto(b)) return null;
  const pregunta = textoEntre(b['pregunta'], 1, 200);
  const crudas = b['opciones'];
  if (pregunta === null || !Array.isArray(crudas) || crudas.length < 2 || crudas.length > 6) return null;
  const opciones: string[] = [];
  for (const o of crudas) {
    const t = textoEntre(o, 1, 80);
    if (t === null) return null;
    opciones.push(t);
  }
  return { pregunta, opciones };
}

const enRango = (v: unknown, def: number, min: number, max: number): number | null => {
  if (v === undefined) return def;
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null;
};

export function validarCorte(
  b: unknown,
): { retryMs: number; modo: 'cerrar' | '503'; duracionMs: number } | null {
  if (b === undefined || b === null) return { retryMs: 8000, modo: 'cerrar', duracionMs: 15000 };
  if (!esObjeto(b)) return null;
  const retryMs = enRango(b['retryMs'], 8000, 1000, 30000);
  const duracionMs = enRango(b['duracionMs'], 15000, 0, 60000);
  const modo = b['modo'] === undefined ? 'cerrar' : b['modo'];
  if (retryMs === null || duracionMs === null || (modo !== 'cerrar' && modo !== '503')) return null;
  return { retryMs, modo, duracionMs };
}

export function validarClienteId(s: unknown): string | null {
  return typeof s === 'string' && /^[a-z0-9]{8,32}$/.test(s) ? s : null;
}

export function validarPagina(b: unknown): { pagina: Pagina } | { accion: 'siguiente' | 'anterior' } | null {
  if (!esObjeto(b)) return null;
  const pagina = PAGINAS.find((p) => p === b['pagina']);
  if (pagina) return { pagina };
  if (b['accion'] === 'siguiente' || b['accion'] === 'anterior') return { accion: b['accion'] };
  return null;
}
