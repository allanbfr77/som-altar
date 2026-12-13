import { useEffect } from "react";

/** Mantém a tela acesa (Screen Wake Lock API: Android Chrome e iOS 16.4+). */
export function useWakeLock(ativo) {
  useEffect(() => {
    if (!ativo || !("wakeLock" in navigator)) return;
    let lock = null;
    let cancelado = false;
    const pedir = async () => {
      try {
        if (document.visibilityState === "visible") lock = await navigator.wakeLock.request("screen");
      } catch {
        /* sem permissão / bateria fraca */
      }
    };
    const aoVoltar = () => {
      if (!cancelado && document.visibilityState === "visible") pedir();
    };
    pedir();
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      cancelado = true;
      document.removeEventListener("visibilitychange", aoVoltar);
      lock?.release().catch(() => {});
    };
  }, [ativo]);
}
