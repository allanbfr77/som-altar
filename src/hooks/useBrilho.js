import { useEffect, useState } from "react";

const CHAVE = "som-altar:brilho";

/** Modo de brilho dos microfones: "normal" ou "suave" (ambiente escuro). Fica salvo no aparelho. */
export function useBrilho() {
  const [brilho, setBrilho] = useState(() => {
    try {
      return localStorage.getItem(CHAVE) === "suave" ? "suave" : "normal";
    } catch {
      return "normal";
    }
  });
  useEffect(() => {
    document.documentElement.dataset.brilho = brilho;
    try {
      localStorage.setItem(CHAVE, brilho);
    } catch {
      /* modo privado: só não salva */
    }
  }, [brilho]);
  return [brilho, () => setBrilho((b) => (b === "suave" ? "normal" : "suave"))];
}
