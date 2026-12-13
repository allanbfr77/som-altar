import { useEffect, useState } from "react";
import { agoraServidor } from "../firebase.js";

/** Hora do servidor (corrigida), atualizada a cada intervalo. */
export function useAgora(intervaloMs = 1000) {
  const [agora, setAgora] = useState(() => agoraServidor());
  useEffect(() => {
    const id = setInterval(() => setAgora(agoraServidor()), intervaloMs);
    return () => clearInterval(id);
  }, [intervaloMs]);
  return agora;
}
