import type { EstadoConexion } from '../store/reductor.ts';

const TEXTOS: Record<EstadoConexion, { titulo: string; detalle: string }> = {
  abierto: { titulo: 'Conectado', detalle: 'El flujo está abierto y recibes los eventos en tiempo real.' },
  conectando: {
    titulo: 'Reconectando…',
    detalle: 'El navegador vuelve a conectar solo y enviará Last-Event-ID para recuperar lo que te perdiste.',
  },
  cerrado: {
    titulo: 'Desconectado',
    detalle: 'El navegador se ha rendido (por ejemplo, tras un 503). La página reintenta con una espera creciente.',
  },
};

export function Corte({ conexion }: { conexion: EstadoConexion }) {
  const { titulo, detalle } = TEXTOS[conexion];
  return (
    <section className={`pagina pagina-corte corte-${conexion}`}>
      <p className="estado-grande">
        <span className={`punto punto-grande punto-${conexion}`} aria-hidden="true" />
        {titulo}
      </p>
      <p className="subtitulo">{detalle}</p>
    </section>
  );
}
