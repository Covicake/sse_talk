import { montarDeck } from './deck.ts';
import { montarAsistente } from './demo.ts';
import { diapositivas } from './diapositivas/index.ts';
import { esModoAsistente } from './nav.ts';
import './estilos.css';

const raiz = document.getElementById('deck') as HTMLElement;
// Con #demo (el enlace del QR) el público ve solo la demo; sin él, el deck completo.
if (esModoAsistente(location.hash)) montarAsistente(raiz);
else montarDeck(raiz, diapositivas);
