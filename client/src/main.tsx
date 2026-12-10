import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { crearConexion } from './store/conexion.ts';
import { crearStore } from './store/store.ts';
import { aplicarTema } from './tema.ts';
import './styles.css';

aplicarTema(location.search);

// El store vive fuera de React: una sola conexión aunque StrictMode monte dos veces.
const store = crearStore({ crearConexion, url: '/events' });

createRoot(document.getElementById('raiz') as HTMLElement).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);
