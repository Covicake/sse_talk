import { useSyncExternalStore } from 'react';
import { enviarReaccion, enviarVoto, generarTexto } from './api.ts';
import { Cabecera } from './componentes/Cabecera.tsx';
import { Streaming } from './componentes/Streaming.tsx';
import { Visor } from './componentes/Visor.tsx';
import { Actividad } from './paginas/Actividad.tsx';
import { Corte } from './paginas/Corte.tsx';
import { Difusion } from './paginas/Difusion.tsx';
import { Entrada } from './paginas/Entrada.tsx';
import { filtrarVisor } from './paginas/filtroVisor.ts';
import { PaginaVotacion } from './paginas/PaginaVotacion.tsx';
import type { EstadoApp } from './store/reductor.ts';
import type { Store } from './store/store.ts';

function PaginaActual({ estado, store }: { estado: EstadoApp; store: Store }) {
  switch (estado.pagina) {
    case 'entrada':
      return <Entrada clientes={estado.clientes} />;
    case 'difusion':
      return <Difusion mensaje={estado.ultimoMensaje} />;
    case 'actividad':
      return <Actividad historial={estado.historial} onReaccion={(tipo) => void enviarReaccion(tipo)} />;
    case 'votacion':
      return <PaginaVotacion votacion={estado.votacion} totales={estado.totales} onVotar={enviarVoto} />;
    case 'corte':
      return <Corte conexion={estado.conexion} />;
    case 'texto':
      return <Streaming generar={(alToken, senal) => generarTexto(alToken, senal, (e, d) => store.registrar(e, d))} />;
  }
}

export function App({ store }: { store: Store }) {
  const estado = useSyncExternalStore(store.suscribir, store.estado);
  const visor = useSyncExternalStore(store.suscribir, store.visor);
  return (
    <main className="app">
      <Cabecera conexion={estado.conexion} clientes={estado.clientes} pagina={estado.pagina} />
      <div className="contenedor-pagina" key={estado.pagina}>
        <PaginaActual estado={estado} store={store} />
      </div>
      <section className="tarjeta visor-tarjeta">
        <h2>Eventos recibidos</h2>
        <Visor entradas={filtrarVisor(visor, estado.pagina)} />
      </section>
    </main>
  );
}
