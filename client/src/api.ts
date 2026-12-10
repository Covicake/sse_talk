import type { TipoReaccion } from '@sse-talk/shared';
import { obtenerClienteId } from './clienteId.ts';
import { crearParser } from './sse.ts';

const cabeceras = () => ({ 'Content-Type': 'application/json', 'X-Cliente': obtenerClienteId() });

/** Una reacción perdida o limitada no merece interrumpir al usuario. */
export async function enviarReaccion(tipo: TipoReaccion): Promise<void> {
  try {
    await fetch('/reaccion', { method: 'POST', headers: cabeceras(), body: JSON.stringify({ tipo }) });
  } catch {
    // sin red: se ignora
  }
}

export async function enviarVoto(opcion: number): Promise<'ok' | 'rechazado'> {
  try {
    const r = await fetch('/voto', { method: 'POST', headers: cabeceras(), body: JSON.stringify({ opcion }) });
    return r.status === 204 ? 'ok' : 'rechazado';
  } catch {
    return 'rechazado';
  }
}

/** Lee un flujo SSE servido por POST (EventSource solo hace GET), como hacen los clientes de las APIs de LLM. */
export async function generarTexto(
  alToken: (texto: string) => void,
  senal: AbortSignal,
  alEvento?: (evento: string, data: unknown) => void,
): Promise<void> {
  const r = await fetch('/generar', { method: 'POST', headers: { 'X-Cliente': obtenerClienteId() }, signal: senal });
  if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`);
  const lector = r.body.getReader();
  const decodificador = new TextDecoder();
  const parsear = crearParser();
  for (;;) {
    const { done, value } = await lector.read();
    if (done) return;
    for (const bloque of parsear(decodificador.decode(value, { stream: true }))) {
      const datos: unknown = bloque.data ? JSON.parse(bloque.data) : {};
      alEvento?.(bloque.evento, datos);
      if (bloque.evento === 'fin') return;
      if (bloque.evento === 'token') alToken((datos as { texto: string }).texto);
    }
  }
}
