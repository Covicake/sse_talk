export function formatearEvento(e: { evento: string; data: unknown; id?: number }): string {
  const id = e.id === undefined ? '' : `id: ${e.id}\n`;
  return `${id}event: ${e.evento}\ndata: ${JSON.stringify(e.data)}\n\n`;
}

export function formatearRetry(ms: number): string {
  return `retry: ${ms}\n\n`;
}

export function formatearComentario(texto: string): string {
  return `: ${texto}\n\n`;
}
