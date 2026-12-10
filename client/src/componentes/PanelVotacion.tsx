import { useState } from 'react';
import type { Votacion } from '@sse-talk/shared';

export function PanelVotacion({
  votacion,
  totales,
  onVotar,
}: {
  votacion: Votacion | null;
  totales: number[];
  onVotar: (opcion: number) => Promise<unknown>;
}) {
  const [elegida, setElegida] = useState<number | null>(null);
  const [preguntaVotada, setPreguntaVotada] = useState<string | null>(null);
  if (!votacion) return null;

  // Una votación nueva con otra pregunta permite votar de nuevo.
  const miVoto = preguntaVotada === votacion.pregunta ? elegida : null;
  const total = totales.reduce((a, b) => a + b, 0);

  const votar = (i: number) => {
    setElegida(i);
    setPreguntaVotada(votacion.pregunta);
    void onVotar(i);
  };

  return (
    <section className="tarjeta votacion" aria-label="Votación">
      <h2>{votacion.pregunta}</h2>
      <ul className="opciones">
        {votacion.opciones.map((opcion, i) => {
          const n = totales[i] ?? 0;
          const pct = total > 0 ? Math.round((100 * n) / total) : 0;
          const contenido = (
            <>
              <span className="barra" style={{ width: `${pct}%` }} aria-hidden="true" />
              <span className="texto">{opcion}</span>
              <span className="cifra">
                {n} ({pct} %)
              </span>
            </>
          );
          return (
            <li key={opcion + i}>
              {votacion.abierta ? (
                <button type="button" className="opcion" aria-pressed={miVoto === i} disabled={miVoto !== null} onClick={() => votar(i)}>
                  {contenido}
                </button>
              ) : (
                <div className="opcion cerrada">{contenido}</div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="nota">{votacion.abierta ? (miVoto !== null ? 'Voto enviado' : 'Votación abierta') : 'Votación cerrada'}</p>
    </section>
  );
}
