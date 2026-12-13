/** Converte Timestamps do Firestore em milissegundos (estimando os pendentes). */
export function paraObjeto(snap) {
  const d = snap.data({ serverTimestamps: "estimate" });
  const o = { id: snap.id };
  for (const [k, v] of Object.entries(d)) o[k] = v && typeof v.toMillis === "function" ? v.toMillis() : v;
  return o;
}

/**
 * Mantém uma assinatura em tempo real viva: se o Firestore a encerrar com
 * erro (permissão ainda não propagada, aparelho reaprovado, queda), assina
 * de novo após 3 s. `assinar(aoErro)` deve devolver a função de cancelar.
 */
export function ouvirResiliente(assinar, esperaMs = 3000) {
  let ativo = true;
  let cancelarAtual = null;
  let timer = null;
  const iniciar = () => {
    cancelarAtual = assinar(() => {
      cancelarAtual?.();
      if (ativo) timer = setTimeout(iniciar, esperaMs);
    });
  };
  iniciar();
  return () => {
    ativo = false;
    clearTimeout(timer);
    cancelarAtual?.();
  };
}
