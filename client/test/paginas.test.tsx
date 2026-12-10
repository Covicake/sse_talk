import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { PAGINAS } from '@sse-talk/shared';
import { App } from '../src/App.tsx';
import { Corte } from '../src/paginas/Corte.tsx';
import { Difusion } from '../src/paginas/Difusion.tsx';
import { Entrada } from '../src/paginas/Entrada.tsx';
import { PaginaVotacion } from '../src/paginas/PaginaVotacion.tsx';
import { filtrarVisor } from '../src/paginas/filtroVisor.ts';
import { estadoInicial, type EstadoApp } from '../src/store/reductor.ts';
import type { EntradaVisor, Store } from '../src/store/store.ts';

afterEach(cleanup);

const entrada = (evento: string, n = 1): EntradaVisor => ({ n, hora: '10:00:00', evento, id: '', data: '{}' });

describe('Entrada', () => {
  it('pinta un punto por asistente y el número', () => {
    const { container } = render(<Entrada clientes={3} />);
    expect(container.querySelectorAll('.punto-cliente')).toHaveLength(3);
    expect(screen.getByText('3')).toBeTruthy();
  });
  it('sin asistentes lo dice y no pinta puntos', () => {
    const { container } = render(<Entrada clientes={0} />);
    expect(container.querySelectorAll('.punto-cliente')).toHaveLength(0);
    expect(screen.getByText(/todavía no hay nadie/i)).toBeTruthy();
  });
  it('con muchísimos asistentes limita los puntos pero muestra la cifra real', () => {
    const { container } = render(<Entrada clientes={1000} />);
    expect(container.querySelectorAll('.punto-cliente').length).toBeLessThanOrEqual(400);
    expect(screen.getByText('1000')).toBeTruthy();
  });
});

describe('Difusion', () => {
  it('muestra el último mensaje en grande o espera', () => {
    const { rerender } = render(<Difusion mensaje={null} />);
    expect(screen.getByText(/esperando un mensaje/i)).toBeTruthy();
    rerender(<Difusion mensaje={{ id: 4, texto: 'Hola desde el servidor' }} />);
    expect(screen.getByText('Hola desde el servidor')).toBeTruthy();
  });
});

describe('PaginaVotacion', () => {
  it('espera la pregunta si no hay votación y la muestra si la hay', () => {
    const { rerender } = render(<PaginaVotacion votacion={null} totales={[]} onVotar={vi.fn()} />);
    expect(screen.getByText(/esperando la pregunta/i)).toBeTruthy();
    rerender(<PaginaVotacion votacion={{ pregunta: '¿Y tú?', opciones: ['a', 'b'], abierta: true }} totales={[0, 0]} onVotar={vi.fn()} />);
    expect(screen.getByText('¿Y tú?')).toBeTruthy();
  });
});

describe('Corte', () => {
  it.each([
    ['abierto', 'Conectado'],
    ['conectando', 'Reconectando…'],
    ['cerrado', 'Desconectado'],
  ] as const)('con la conexión %s muestra «%s» en grande', (conexion, texto) => {
    render(<Corte conexion={conexion} />);
    expect(screen.getByText(texto)).toBeTruthy();
  });
});

describe('filtrarVisor', () => {
  const todas = ['estado', 'stats', 'mensaje', 'votacion', 'votos', 'pagina', 'sistema'].map((e, i) => entrada(e, i));
  const eventos = (p: (typeof PAGINAS)[number]) => filtrarVisor(todas, p).map((e) => e.evento);

  it('stats solo aparece en actividad', () => {
    for (const p of PAGINAS) expect(eventos(p).includes('stats')).toBe(p === 'actividad');
  });
  it('los cambios de página y los avisos del sistema salen en todas', () => {
    for (const p of PAGINAS) {
      expect(eventos(p)).toContain('pagina');
      expect(eventos(p)).toContain('sistema');
    }
  });
  it('cada página enseña los eventos que le corresponden', () => {
    expect(eventos('difusion')).toContain('mensaje');
    expect(eventos('votacion')).toEqual(expect.arrayContaining(['votacion', 'votos']));
    expect(eventos('corte')).toEqual(expect.arrayContaining(['estado', 'mensaje']));
  });
  it('token y fin (el texto generado) solo salen en la página de texto', () => {
    const conTexto = [...todas, entrada('token', 20), entrada('fin', 21)];
    for (const p of PAGINAS) {
      const evs = filtrarVisor(conTexto, p).map((e) => e.evento);
      expect(evs.includes('token')).toBe(p === 'texto');
      expect(evs.includes('fin')).toBe(p === 'texto');
    }
  });
  it('conserva el orden de llegada', () => {
    expect(filtrarVisor(todas, 'corte').map((e) => e.n)).toEqual([...filtrarVisor(todas, 'corte').map((e) => e.n)].sort((a, b) => a - b));
  });
});

describe('App: una página cada vez', () => {
  const tienda = (e: Partial<EstadoApp>, visor: EntradaVisor[] = []): Store => {
    const estado = { ...estadoInicial, ...e };
    return { suscribir: () => () => {}, estado: () => estado, visor: () => visor, registrar: () => {}, cerrar: () => {} };
  };

  it('muestra solo la página que dice el servidor', () => {
    const { container, rerender } = render(<App store={tienda({ pagina: 'entrada', clientes: 5 })} />);
    expect(container.querySelectorAll('.punto-cliente')).toHaveLength(5);
    expect(screen.queryAllByRole('button', { name: /aplauso/i })).toHaveLength(0);
    rerender(<App store={tienda({ pagina: 'actividad' })} />);
    expect(screen.getAllByRole('button', { name: /aplauso/i })).toHaveLength(1);
    expect(container.querySelectorAll('.punto-cliente')).toHaveLength(0);
    rerender(<App store={tienda({ pagina: 'difusion', ultimoMensaje: { id: 1, texto: 'Buenas' } })} />);
    expect(screen.getByText('Buenas')).toBeTruthy();
  });

  it('el visor de eventos filtra por página', () => {
    const visor = [entrada('stats', 1), entrada('mensaje', 2)];
    render(<App store={tienda({ pagina: 'difusion' }, visor)} />);
    const region = screen.getByRole('region', { name: 'Eventos recibidos' });
    expect(region.textContent).toContain('mensaje');
    expect(region.textContent).not.toContain('stats');
  });
});
