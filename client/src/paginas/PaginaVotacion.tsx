import type { Votacion } from '@sse-talk/shared';
import { PanelVotacion } from '../componentes/PanelVotacion.tsx';

export function PaginaVotacion(props: {
  votacion: Votacion | null;
  totales: number[];
  onVotar: (opcion: number) => Promise<unknown>;
}) {
  return (
    <section className="pagina pagina-votacion">
      {props.votacion ? <PanelVotacion {...props} /> : <p className="espera">Esperando la pregunta del presentador…</p>}
      <p className="nota">Tu voto viaja por un POST normal; los resultados vuelven por SSE.</p>
    </section>
  );
}
