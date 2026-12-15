/** Vibração curta de confirmação de toque (Android; o iPhone ignora). */
export function vibrar(ms = 12) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* sem suporte */
  }
}
