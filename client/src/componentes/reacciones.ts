import type { TipoReaccion } from '@sse-talk/shared';

export const REACCIONES: Record<TipoReaccion, { emoji: string; nombre: string }> = {
  aplauso: { emoji: '👏', nombre: 'Aplauso' },
  corazon: { emoji: '❤️', nombre: 'Corazón' },
  mente: { emoji: '🤯', nombre: 'Mente' },
  risa: { emoji: '😄', nombre: 'Risa' },
};
