import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Streaming } from '../src/componentes/Streaming.tsx';

afterEach(cleanup);

type Generar = (alToken: (t: string) => void, senal: AbortSignal) => Promise<void>;

describe('Streaming', () => {
  it('acumula los tokens y marca el final', async () => {
    const generar: Generar = async (alToken) => {
      alToken('Hola ');
      alToken('mundo');
    };
    render(<Streaming generar={generar} />);
    fireEvent.click(screen.getByRole('button', { name: /generar/i }));
    expect(await screen.findByText('Terminado')).toBeTruthy();
    expect(screen.getByText('Hola mundo')).toBeTruthy();
  });

  it('parar aborta la señal, marca cancelado y descarta los tokens que lleguen después', async () => {
    let señal: AbortSignal | undefined;
    let enviar: (t: string) => void = () => {};
    const generar: Generar = (alToken, s) =>
      new Promise((_, rechazar) => {
        señal = s;
        enviar = alToken;
        alToken('uno ');
        s.addEventListener('abort', () => rechazar(new DOMException('abort', 'AbortError')));
      });
    render(<Streaming generar={generar} />);
    fireEvent.click(screen.getByRole('button', { name: /generar/i }));
    expect(await screen.findByText('uno')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /parar/i }));
    expect(señal?.aborted).toBe(true);
    expect(await screen.findByText('Cancelado')).toBeTruthy();
    enviar('dos ');
    expect(screen.queryByText(/dos/)).toBeNull();
  });

  it('muestra un error si la generación falla sin cancelar', async () => {
    const generar: Generar = async () => {
      throw new Error('HTTP 429');
    };
    render(<Streaming generar={generar} />);
    fireEvent.click(screen.getByRole('button', { name: /generar/i }));
    expect(await screen.findByText('Error')).toBeTruthy();
  });

  it('al desmontar aborta la generación en curso', () => {
    let señal: AbortSignal | undefined;
    const generar: Generar = (_alToken, s) => {
      señal = s;
      return new Promise(() => {});
    };
    const { unmount } = render(<Streaming generar={generar} />);
    fireEvent.click(screen.getByRole('button', { name: /generar/i }));
    unmount();
    expect(señal?.aborted).toBe(true);
  });
});
