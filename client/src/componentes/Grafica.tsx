import { TIPOS_REACCION, type Stats, type TipoReaccion } from '@sse-talk/shared';
import { rutaSuave } from './curva.ts';
import { REACCIONES } from './reacciones.ts';

const VENTANA = 60;
const W = 640;
const H = 260;
const IZQ = 34;
const DER = 8;
const ARRIBA = 12;
const ABAJO = 26;
const PASOS = [4, 8, 12, 20, 40, 80, 120, 200, 400, 800, 1200, 2000, 4000];

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const valor = (s: Stats, t: TipoReaccion): number =>
  num((s.reacciones as Partial<Record<TipoReaccion, unknown>> | undefined)?.[t]);

/** Máximo del eje: el primer escalón redondo que deja un poco de aire sobre el pico. */
const maximoEje = (pico: number): number =>
  PASOS.find((p) => p >= pico * 1.15) ?? Math.ceil((pico * 1.15) / 2000) * 2000;

export function Grafica({ historial }: { historial: Stats[] }) {
  const datos = historial.slice(-VENTANA);
  if (datos.length === 0) {
    return (
      <div className="grafica grafica-vacia">
        <p>Sin datos todavía</p>
      </div>
    );
  }

  // Apilado: acumulados[i][k] es la suma de las k primeras reacciones en el punto i.
  const acumulados = datos.map((d) => {
    let suma = 0;
    return TIPOS_REACCION.map((t) => (suma += valor(d, t)));
  });
  const max = maximoEje(Math.max(0, ...acumulados.map((a) => a[a.length - 1] ?? 0)));

  const ancho = W - IZQ - DER;
  const paso = ancho / (VENTANA - 1);
  const x = (i: number) => IZQ + ancho - (datos.length - 1 - i) * paso;
  const y = (v: number) => ARRIBA + (1 - v / max) * (H - ARRIBA - ABAJO);
  const base = y(0);
  const primero = x(0);
  const ultimo = x(datos.length - 1);

  const borde = (k: number) => rutaSuave(acumulados.map((a, i) => [x(i), y(a[k] ?? 0)] as const));
  const actual = datos[datos.length - 1] as Stats;
  const marcasY = [0, max / 2, max];

  return (
    <div className="grafica">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Reacciones por segundo de todos los asistentes, últimos 60 segundos">
        <defs>
          {TIPOS_REACCION.map((t) => (
            <linearGradient key={t} id={`degradado-${t}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style={{ stopColor: `var(--serie-${t})`, stopOpacity: 0.85 }} />
              <stop offset="100%" style={{ stopColor: `var(--serie-${t})`, stopOpacity: 0.3 }} />
            </linearGradient>
          ))}
        </defs>
        {marcasY.map((v) => (
          <g key={v}>
            <line className="rejilla-y" x1={IZQ} x2={W - DER} y1={y(v)} y2={y(v)} />
            <text className="eje-y" x={IZQ - 8} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {[...TIPOS_REACCION].reverse().map((t) => (
          <path
            key={t}
            className={`serie-area serie-${t}`}
            fill={`url(#degradado-${t})`}
            d={`${borde(TIPOS_REACCION.indexOf(t))} L${ultimo.toFixed(2)},${base.toFixed(2)} L${primero.toFixed(2)},${base.toFixed(2)} Z`}
          />
        ))}
        {TIPOS_REACCION.map((t) => (
          <path key={t} className={`serie-linea serie-${t}`} fill="none" d={borde(TIPOS_REACCION.indexOf(t))} />
        ))}
        <text className="eje-x" x={IZQ} y={H - 6}>
          hace 60 s
        </text>
        <text className="eje-x" x={IZQ + ancho / 2} y={H - 6} textAnchor="middle">
          hace 30 s
        </text>
        <text className="eje-x" x={W - DER} y={H - 6} textAnchor="end">
          ahora
        </text>
      </svg>
      <ul className="leyenda">
        {TIPOS_REACCION.map((t) => (
          <li key={t} aria-label={`${REACCIONES[t].nombre}: ${valor(actual, t)} por segundo`}>
            <span className={`muestra serie-${t}`} aria-hidden="true" />
            <span aria-hidden="true">{REACCIONES[t].emoji}</span>
            <strong aria-hidden="true">{valor(actual, t)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
