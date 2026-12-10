import type { EntradaVisor } from '../store/store.ts';

const MAX_DATOS = 160;

export function Visor({ entradas }: { entradas: EntradaVisor[] }) {
  return (
    <div className="visor" role="region" aria-label="Eventos recibidos">
      <ol>
        {[...entradas].reverse().map((e) => (
          <li key={e.n} className={`entrada entrada-${e.evento}`}>
            <span className="hora">{e.hora}</span> <strong className="evento">{e.evento}</strong>
            {e.id ? <span className="id"> id {e.id}</span> : null}{' '}
            <code className="datos">{e.data.length > MAX_DATOS ? `${e.data.slice(0, MAX_DATOS)}…` : e.data}</code>
          </li>
        ))}
      </ol>
    </div>
  );
}
