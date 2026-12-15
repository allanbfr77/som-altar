import { useEffect, useState } from "react";

/** Mesma condição do CSS: celular deitado (pouca altura) usa 4 colunas na grade. */
export const CONSULTA_DEITADO = "(orientation: landscape) and (max-height: 520px)";

export function useColunas() {
  const consulta = () => (typeof window !== "undefined" && window.matchMedia?.(CONSULTA_DEITADO).matches ? 4 : 3);
  const [colunas, setColunas] = useState(consulta);
  useEffect(() => {
    const mq = window.matchMedia?.(CONSULTA_DEITADO);
    if (!mq) return;
    const aoMudar = () => setColunas(mq.matches ? 4 : 3);
    mq.addEventListener?.("change", aoMudar);
    return () => mq.removeEventListener?.("change", aoMudar);
  }, []);
  return colunas;
}
