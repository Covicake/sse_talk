import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

export class ErrorHttp extends Error {
  status: number;
  constructor(status: number, mensaje: string) {
    super(mensaje);
    this.status = status;
  }
}

/** Lee y parsea el cuerpo JSON. Devuelve undefined si está vacío. */
export async function leerCuerpoJson(req: IncomingMessage, maxBytes: number): Promise<unknown> {
  const trozos: Buffer[] = [];
  let total = 0;
  for await (const trozo of req) {
    const b = Buffer.isBuffer(trozo) ? trozo : Buffer.from(trozo as string);
    total += b.length;
    if (total > maxBytes) throw new ErrorHttp(413, 'cuerpo demasiado grande');
    trozos.push(b);
  }
  if (total === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(trozos).toString('utf8'));
  } catch {
    throw new ErrorHttp(400, 'JSON inválido');
  }
}

/** Con un único proxy de confianza, la última entrada de X-Forwarded-For es la que añadió él. */
export function ipDelCliente(req: IncomingMessage, trustProxy: boolean): string {
  if (trustProxy) {
    const xff = req.headers['x-forwarded-for'];
    const valor = Array.isArray(xff) ? xff.join(',') : xff;
    const ultima = valor
      ?.split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .at(-1);
    if (ultima) return ultima;
  }
  return req.socket.remoteAddress ?? 'desconocida';
}

const resumen = (s: string) => createHash('sha256').update(s).digest();

export function tokenValido(cabecera: string | undefined, esperado: string): boolean {
  if (!cabecera?.startsWith('Bearer ')) return false;
  return timingSafeEqual(resumen(cabecera.slice(7)), resumen(esperado));
}
