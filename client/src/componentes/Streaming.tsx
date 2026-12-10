import { useEffect, useRef, useState } from 'react';

type Fase = 'inactivo' | 'generando' | 'terminado' | 'cancelado' | 'error';

const ETIQUETAS: Record<Fase, string> = {
  inactivo: 'Listo para generar',
  generando: 'Generando…',
  terminado: 'Terminado',
  cancelado: 'Cancelado',
  error: 'Error',
};

export function Streaming({
  generar,
}: {
  generar: (alToken: (texto: string) => void, senal: AbortSignal) => Promise<void>;
}) {
  const [texto, setTexto] = useState('');
  const [fase, setFase] = useState<Fase>('inactivo');
  const control = useRef<AbortController | null>(null);

  // Si el componente se desmonta a mitad de generación, se cierra la conexión.
  useEffect(() => () => control.current?.abort(), []);

  const iniciar = async () => {
    control.current?.abort();
    const mio = new AbortController();
    control.current = mio;
    setTexto('');
    setFase('generando');
    try {
      await generar((t) => {
        if (!mio.signal.aborted) setTexto((anterior) => anterior + t);
      }, mio.signal);
      if (!mio.signal.aborted) setFase('terminado');
    } catch {
      setFase(mio.signal.aborted ? 'cancelado' : 'error');
    }
  };

  const parar = () => {
    control.current?.abort();
    setFase('cancelado');
  };

  return (
    <section className="tarjeta ancha" aria-label="Texto en streaming">
      <h2>Texto en streaming</h2>
      <div className="acciones">
        <button type="button" className="boton" onClick={() => void iniciar()} disabled={fase === 'generando'}>
          Generar
        </button>
        <button type="button" className="boton secundario" onClick={parar} disabled={fase !== 'generando'}>
          Parar
        </button>
      </div>
      <p className="salida" aria-live="polite">
        {texto}
      </p>
      <p className="nota">{ETIQUETAS[fase]}</p>
    </section>
  );
}
