import type { Stats, TipoReaccion } from '@sse-talk/shared';
import { Grafica } from '../componentes/Grafica.tsx';
import { Reacciones } from '../componentes/Reacciones.tsx';

export function Actividad({ historial, onReaccion }: { historial: Stats[]; onReaccion: (tipo: TipoReaccion) => void }) {
  return (
    <section className="pagina pagina-actividad">
      <Reacciones onReaccion={onReaccion} />
      <Grafica historial={historial} />
    </section>
  );
}
