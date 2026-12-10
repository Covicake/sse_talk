import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.map': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

function noEncontrado(res: ServerResponse): void {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('no encontrado');
}

/** Sirve el cliente compilado. `rutaBruta` es la ruta sin normalizar, tal como llegó. */
export async function servirEstatico(
  staticDir: string,
  rutaBruta: string,
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  let ruta: string;
  try {
    ruta = decodeURIComponent(rutaBruta);
  } catch {
    return noEncontrado(res);
  }
  if (ruta.includes('\0') || ruta.split('/').includes('..') || ruta.includes('\\')) return noEncontrado(res);

  const raiz = resolve(staticDir);
  let archivo = resolve(join(raiz, ruta === '/' ? 'index.html' : ruta));
  if (archivo !== raiz && !archivo.startsWith(raiz + sep)) return noEncontrado(res);

  let info = await stat(archivo).catch(() => null);
  if (info?.isDirectory()) {
    // Una carpeta sirve su index.html (por ejemplo /slides/ con las diapositivas).
    archivo = join(archivo, 'index.html');
    info = await stat(archivo).catch(() => null);
  }
  if (!info?.isFile()) {
    // Una ruta con extensión que no existe es un 404 real; el resto es una ruta de la SPA.
    if (extname(ruta)) return noEncontrado(res);
    archivo = join(raiz, 'index.html');
    info = await stat(archivo).catch(() => null);
    if (!info?.isFile()) return noEncontrado(res);
  }

  const inmutable = /\/assets\//.test(ruta); // /assets/… y /demo/assets/… llevan hash en el nombre
  res.writeHead(200, {
    'Content-Type': TIPOS[extname(archivo)] ?? 'application/octet-stream',
    'Content-Length': info.size,
    'Cache-Control': inmutable ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  if (req.method === 'HEAD') return void res.end();
  createReadStream(archivo).pipe(res);
}
