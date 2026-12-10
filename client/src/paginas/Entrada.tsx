const MAX_PUNTOS = 400;

export function Entrada({ clientes }: { clientes: number }) {
  const puntos = Math.max(0, Math.min(clientes, MAX_PUNTOS));
  return (
    <section className="pagina pagina-entrada">
      <p className="numero-grande">{clientes}</p>
      <p className="subtitulo">
        {clientes === 0 ? 'Todavía no hay nadie conectado' : clientes === 1 ? 'persona conectada' : 'personas conectadas'}
      </p>
      <div className="puntos" role="img" aria-label={`${clientes} conexiones abiertas`}>
        {Array.from({ length: puntos }, (_, i) => (
          <span key={i} className="punto-cliente" />
        ))}
      </div>
      <p className="nota">Cada punto es una petición HTTP abierta que el servidor no ha terminado.</p>
    </section>
  );
}
