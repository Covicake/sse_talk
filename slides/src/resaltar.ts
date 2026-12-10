import { esc } from './util.ts';

const CLAVES = 'const|let|var|function|return|new|for|of|in|type|import|from|export|async|await|if|else|class|interface|typeof|void|null|true|false';

// Una sola pasada, de izquierda a derecha; el orden de las alternativas importa.
const TOKEN = new RegExp(
  [
    '(\\/\\/.*$)', // 1 comentario
    '(`(?:\\\\.|[^`\\\\])*`)', // 2 plantilla
    "('(?:\\\\.|[^'\\\\])*'|\"(?:\\\\.|[^\"\\\\])*\")", // 3 cadena
    `\\b(${CLAVES})\\b`, // 4 palabra clave
    '\\b(\\d+(?:\\.\\d+)?)\\b', // 5 número
    '\\b([A-Z][A-Za-z0-9]*)\\b', // 6 tipo o clase
    '\\b([A-Za-z_$][\\w$]*)(?=\\()', // 7 función o método
  ].join('|'),
  'g',
);

/** El texto de una plantilla va en verde y lo que hay dentro de ${…} en el color normal. */
function plantilla(t: string): string {
  return t
    .split(/(\$\{[^}]*\})/)
    .map((p, i) => (i % 2 ? `<span class="p">${esc(p)}</span>` : p ? `<span class="s">${esc(p)}</span>` : ''))
    .join('');
}

/** Resalta una línea de TypeScript. Devuelve HTML ya escapado. */
export function resaltar(linea: string): string {
  let salida = '';
  let ultimo = 0;
  for (const m of linea.matchAll(TOKEN)) {
    const i = m.index ?? 0;
    salida += esc(linea.slice(ultimo, i));
    const [texto, com, plant, cad, clave, num, tipo, fn] = m;
    if (com) salida += `<span class="c">${esc(com)}</span>`;
    else if (plant) salida += plantilla(plant);
    else if (cad) salida += `<span class="s">${esc(cad)}</span>`;
    else if (clave) salida += `<span class="k">${clave}</span>`;
    else if (num) salida += `<span class="n">${num}</span>`;
    else if (tipo) salida += `<span class="t">${tipo}</span>`;
    else if (fn) salida += `<span class="f">${fn}</span>`;
    ultimo = i + (texto?.length ?? 0);
  }
  return salida + esc(linea.slice(ultimo));
}
