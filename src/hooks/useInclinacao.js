import { useEffect } from "react";

const limitar = (v) => Math.max(-1, Math.min(1, v));

/**
 * Brilho 3D dos orbes: o reflexo de vidro acompanha a inclinação do aparelho.
 * Grava --gx/--gy (-1..1) no <html>. Sem giroscópio, ou com "reduzir movimento",
 * não faz nada (o reflexo fica parado). No iOS a permissão é pedida no 1º toque.
 */
export function useInclinacao() {
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.DeviceOrientationEvent === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const raiz = document.documentElement;
    let gx = 0;
    let gy = 0;
    let ouvindo = false;

    const aoInclinar = (e) => {
      if (e.gamma == null || e.beta == null) return;
      // suaviza: o celular balança na mão, o brilho não deve tremer
      gx += (limitar(e.gamma / 30) - gx) * 0.2;
      gy += (limitar((e.beta - 45) / 30) - gy) * 0.2;
      raiz.style.setProperty("--gx", gx.toFixed(3));
      raiz.style.setProperty("--gy", gy.toFixed(3));
    };
    const ouvir = () => {
      if (ouvindo) return;
      ouvindo = true;
      window.addEventListener("deviceorientation", aoInclinar);
    };

    const pedir = window.DeviceOrientationEvent.requestPermission;
    let aoTocar = null;
    if (typeof pedir === "function") {
      // iOS: exige um gesto do usuário
      aoTocar = () => {
        pedir.call(window.DeviceOrientationEvent).then((r) => r === "granted" && ouvir()).catch(() => {});
      };
      window.addEventListener("pointerdown", aoTocar, { once: true });
    } else {
      ouvir();
    }

    return () => {
      window.removeEventListener("deviceorientation", aoInclinar);
      if (aoTocar) window.removeEventListener("pointerdown", aoTocar);
      raiz.style.removeProperty("--gx");
      raiz.style.removeProperty("--gy");
    };
  }, []);
}
