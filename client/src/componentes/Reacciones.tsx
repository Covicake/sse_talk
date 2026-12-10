import { TIPOS_REACCION, type TipoReaccion } from '@sse-talk/shared';
import { REACCIONES } from './reacciones.ts';

export function Reacciones({ onReaccion }: { onReaccion: (tipo: TipoReaccion) => void }) {
  return (
    <div className="reacciones">
      {TIPOS_REACCION.map((tipo) => (
        <button key={tipo} type="button" className="reaccion" aria-label={REACCIONES[tipo].nombre} onClick={() => onReaccion(tipo)}>
          <span aria-hidden="true">{REACCIONES[tipo].emoji}</span>
        </button>
      ))}
    </div>
  );
}
