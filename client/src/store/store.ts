import { obtenerClienteId } from '../clienteId.ts';
import type { crearConexion as CrearConexion } from './conexion.ts';
import { estadoInicial, reducir, type EstadoApp } from './reductor.ts';

export type EntradaVisor = { n: number; hora: string; evento: string; id: string; data: string };

const VOLCADO_MS = 250;
const MAX_VISOR = 100;

/** Un único store para toda la aplicación: una sola conexión, con notificaciones agrupadas. */
export type Store = ReturnType<typeof crearStore>;

export function crearStore(o: { crearConexion: typeof CrearConexion; url: string }) {
  let actual: EstadoApp = estadoInicial;
  let publicado: EstadoApp = estadoInicial;
  let visorInterno: EntradaVisor[] = [];
  let visorPublicado: EntradaVisor[] = [];
  let contador = 0;
  let ultimoId = '';
  let abiertaAlgunaVez = false;
  let huboCaida = false;
  let parado = false;
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  let ultimoEnvio = Date.now();
  const suscriptores = new Set<() => void>();

  const volcar = (): void => {
    temporizador = undefined;
    publicado = actual;
    visorPublicado = visorInterno;
    for (const cb of [...suscriptores]) cb();
  };
  const programar = (): void => {
    if (!temporizador && !parado) temporizador = setTimeout(volcar, VOLCADO_MS);
  };
  const anotar = (evento: string, id: string, data: string): void => {
    visorInterno = [...visorInterno, { n: ++contador, hora: new Date().toTimeString().slice(0, 8), evento, id, data }].slice(-MAX_VISOR);
  };

  const separador = o.url.includes('?') ? '&' : '?';
  const conexion = o.crearConexion({
    url: `${o.url}${separador}c=${obtenerClienteId()}`,
    alEvento(evento, data, id) {
      if (id) ultimoId = id;
      if (evento === 'stats' || evento === 'estado') ultimoEnvio = Date.now();
      anotar(evento, id, JSON.stringify(data));
      actual = reducir(actual, { tipo: 'evento', evento, data, ...(id ? { id: Number(id) } : {}) });
      programar();
    },
    alEstado(estado) {
      if (estado === 'abierto') {
        if (huboCaida) anotar('sistema', '', `reconectado, último id ${ultimoId || 'ninguno'}`);
        huboCaida = false;
        abiertaAlgunaVez = true;
      } else if (abiertaAlgunaVez && !huboCaida) {
        anotar('sistema', '', 'conexión perdida: el navegador reintenta');
        huboCaida = true;
      }
      actual = reducir(actual, { tipo: 'conexion', estado });
      programar();
    },
  });

  // Reloj local: si el servidor calla (nadie reacciona), la gráfica sigue avanzando con segundos a cero.
  const reloj = setInterval(() => {
    if (parado || Date.now() - ultimoEnvio < 1500) return;
    actual = reducir(actual, { tipo: 'tick', t: Date.now() });
    programar();
  }, 1000);

  return {
    suscribir(cb: () => void): () => void {
      suscriptores.add(cb);
      return () => suscriptores.delete(cb);
    },
    estado: (): EstadoApp => publicado,
    visor: (): EntradaVisor[] => visorPublicado,
    /** Anota en el visor un evento que no llegó por /events (p. ej. el texto de /generar). */
    registrar(evento: string, data: unknown): void {
      anotar(evento, '', JSON.stringify(data));
      programar();
    },
    cerrar(): void {
      parado = true;
      clearInterval(reloj);
      clearTimeout(temporizador);
      conexion.cerrar();
    },
  };
}
