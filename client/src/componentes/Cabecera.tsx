import { PAGINAS, type Pagina } from '@sse-talk/shared';
import type { EstadoConexion } from '../store/reductor.ts';

export function Cabecera({ conexion, clientes, pagina }: { conexion: EstadoConexion; clientes: number; pagina?: Pagina }) {
  return (
    <header className="cabecera">
      <h1>SSE en directo</h1>
      <p className="estado">
        <span className={`punto punto-${conexion}`} aria-hidden="true" />
        Conexión: <strong>{conexion}</strong>
        <span className="separador" aria-hidden="true">·</span>
        <strong>{clientes}</strong> <span>{clientes === 1 ? 'conectado' : 'conectados'}</span>
        {pagina ? (
          <>
            <span className="separador" aria-hidden="true">·</span>
            <span className="pagina-actual">
              <span>{`${PAGINAS.indexOf(pagina) + 1} / ${PAGINAS.length}`}</span> <strong>{pagina}</strong>
            </span>
          </>
        ) : null}
      </p>
    </header>
  );
}
