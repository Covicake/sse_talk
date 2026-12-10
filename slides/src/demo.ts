/** Dónde está la demo: junto al deck en la web, o en el servidor público si el deck se abre como archivo. */
export const urlDemo = (protocolo: string): string =>
  /^https?:$/.test(protocolo) ? '/demo/' : 'https://sse.covicake.com/demo/';

/** Modo asistente: solo la demo, a pantalla completa, sin nada del deck. */
export function montarAsistente(raiz: HTMLElement, protocolo: string = location.protocol): void {
  raiz.innerHTML = `<iframe class="marco-asistente" src="${urlDemo(protocolo)}" title="Demo en directo"></iframe>`;
  document.title = 'SSE en directo';
}
