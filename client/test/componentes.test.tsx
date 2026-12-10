import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Stats } from '@sse-talk/shared';
import { Cabecera } from '../src/componentes/Cabecera.tsx';
import { Grafica } from '../src/componentes/Grafica.tsx';
import { PanelVotacion } from '../src/componentes/PanelVotacion.tsx';
import { Reacciones } from '../src/componentes/Reacciones.tsx';
import { Visor } from '../src/componentes/Visor.tsx';

afterEach(cleanup);

const stat = (t: number, n = 0): Stats => ({
  t,
  reacciones: { aplauso: n, corazon: n, mente: n, risa: n },
  clientes: 3,
});

describe('Cabecera', () => {
  it.each(['conectando', 'abierto', 'cerrado'] as const)('muestra el estado %s y el número de asistentes', (estado) => {
    render(<Cabecera conexion={estado} clientes={12} />);
    expect(screen.getByText(estado)).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
  });
});

describe('Cabecera: página', () => {
  it('muestra el número y el nombre de la página actual', () => {
    render(<Cabecera conexion="abierto" clientes={2} pagina="actividad" />);
    expect(screen.getByText('3 / 6')).toBeTruthy();
    expect(screen.getByText('actividad')).toBeTruthy();
  });
});

describe('Cabecera: singular y plural', () => {
  it('dice «conectado» con un asistente y «conectados» con varios', () => {
    const { rerender } = render(<Cabecera conexion="abierto" clientes={1} />);
    expect(screen.getByText('conectado')).toBeTruthy();
    rerender(<Cabecera conexion="abierto" clientes={2} />);
    expect(screen.getByText('conectados')).toBeTruthy();
  });
});

describe('Grafica', () => {
  it('sin historial muestra el aviso y no genera NaN', () => {
    const { container } = render(<Grafica historial={[]} />);
    expect(screen.getByText('Sin datos todavía')).toBeTruthy();
    expect(container.innerHTML).not.toContain('NaN');
  });

  it('con todo a cero no divide por cero', () => {
    const { container } = render(<Grafica historial={[stat(1), stat(2), stat(3)]} />);
    expect(container.innerHTML).not.toContain('NaN');
    expect(container.innerHTML).not.toContain('Infinity');
  });

  it('con 60 puntos dibuja 4 curvas suavizadas de 59 tramos y 4 áreas apiladas', () => {
    const historial = Array.from({ length: 60 }, (_, i) => stat(i, i % 5));
    const { container } = render(<Grafica historial={historial} />);
    const lineas = container.querySelectorAll('path.serie-linea');
    expect(lineas).toHaveLength(4);
    lineas.forEach((l) => expect(((l.getAttribute('d') ?? '').match(/C/g) ?? []).length).toBe(59));
    expect(container.querySelectorAll('path.serie-area')).toHaveLength(4);
  });

  it('con datos malformados sigue sin generar NaN', () => {
    const roto = { t: 1, clientes: 2, reacciones: { aplauso: 'x' } } as unknown as Stats;
    const { container } = render(<Grafica historial={[roto, stat(2, 3)]} />);
    expect(container.innerHTML).not.toContain('NaN');
  });

  it('muestra el valor actual de cada reacción y el eje de tiempo', () => {
    const ultimo: Stats = { t: 2, clientes: 1, reacciones: { aplauso: 3, corazon: 0, mente: 7, risa: 1 } };
    render(<Grafica historial={[stat(1), ultimo]} />);
    expect(screen.getByLabelText('Aplauso: 3 por segundo')).toBeTruthy();
    expect(screen.getByLabelText('Mente: 7 por segundo')).toBeTruthy();
    expect(screen.getByText('hace 60 s')).toBeTruthy();
    expect(screen.getByText('ahora')).toBeTruthy();
  });

  it('la escala se adapta a los picos y se redondea', () => {
    const { container } = render(<Grafica historial={[stat(1, 0), stat(2, 9)]} />);
    const etiquetas = Array.from(container.querySelectorAll('.eje-y')).map((e) => e.textContent);
    expect(etiquetas).toContain('0');
    expect(etiquetas.length).toBeGreaterThanOrEqual(3);
    expect(etiquetas.every((e) => /^\d+$/.test(e ?? ''))).toBe(true);
  });
});

describe('Reacciones', () => {
  it('pulsar aplauso llama a onReaccion con el tipo', () => {
    const onReaccion = vi.fn();
    render(<Reacciones onReaccion={onReaccion} />);
    fireEvent.click(screen.getByRole('button', { name: /aplauso/i }));
    expect(onReaccion).toHaveBeenCalledWith('aplauso');
    expect(screen.getAllByRole('button')).toHaveLength(4);
  });
});

describe('PanelVotacion', () => {
  const abierta = { pregunta: '¿Qué usabas?', opciones: ['polling', 'websockets'], abierta: true };

  it('no renderiza nada sin votación', () => {
    const { container } = render(<PanelVotacion votacion={null} totales={[]} onVotar={vi.fn()} />);
    expect(container.innerHTML).toBe('');
  });

  it('al votar desactiva las opciones y marca la elegida', () => {
    const onVotar = vi.fn(async () => 'ok');
    render(<PanelVotacion votacion={abierta} totales={[0, 0]} onVotar={onVotar} />);
    fireEvent.click(screen.getByRole('button', { name: /websockets/i }));
    expect(onVotar).toHaveBeenCalledWith(1);
    const botones = screen.getAllByRole('button') as HTMLButtonElement[];
    expect(botones.every((b) => b.disabled)).toBe(true);
    expect(screen.getByRole('button', { name: /websockets/i }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /polling/i }).getAttribute('aria-pressed')).toBe('false');
  });

  it('con la votación cerrada muestra solo resultados', () => {
    render(<PanelVotacion votacion={{ ...abierta, abierta: false }} totales={[3, 1]} onVotar={vi.fn()} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByText(/polling/)).toBeTruthy();
    expect(screen.getByText(/75 %/)).toBeTruthy();
  });

  it('con total cero las barras miden 0 %', () => {
    const { container } = render(<PanelVotacion votacion={abierta} totales={[0, 0]} onVotar={vi.fn()} />);
    const barras = container.querySelectorAll<HTMLElement>('.barra');
    expect(barras).toHaveLength(2);
    barras.forEach((b) => expect(b.style.width).toBe('0%'));
  });
});

describe('Visor', () => {
  it('muestra las entradas más recientes primero y tiene nombre accesible', () => {
    const entradas = [
      { n: 1, hora: '10:00:00', evento: 'mensaje', id: '1', data: '{"texto":"a"}' },
      { n: 2, hora: '10:00:01', evento: 'stats', id: '', data: '{"t":1}' },
    ];
    render(<Visor entradas={entradas} />);
    const region = screen.getByRole('region', { name: 'Eventos recibidos' });
    expect(region).toBeTruthy();
    const items = screen.getAllByRole('listitem');
    expect(items[0]?.textContent).toContain('stats');
    expect(items[1]?.textContent).toContain('mensaje');
  });

  it('recorta los datos muy largos', () => {
    render(<Visor entradas={[{ n: 1, hora: 'h', evento: 'estado', id: '', data: 'x'.repeat(500) }]} />);
    expect(screen.getByRole('listitem').textContent?.length).toBeLessThan(300);
  });
});
