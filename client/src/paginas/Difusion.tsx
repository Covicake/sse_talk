export function Difusion({ mensaje }: { mensaje: { id: number; texto: string } | null }) {
  return (
    <section className="pagina pagina-difusion">
      {mensaje ? (
        <p className="mensaje-grande" key={mensaje.id}>
          {mensaje.texto}
        </p>
      ) : (
        <p className="espera">Esperando un mensaje del presentador…</p>
      )}
      <p className="nota">Lo dispara una petición HTTP normal; el servidor la reparte a todos por SSE.</p>
    </section>
  );
}
