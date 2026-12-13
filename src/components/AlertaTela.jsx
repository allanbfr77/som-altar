import { useEffect } from "react";

/**
 * Alerta de tela cheia. "normal": pisca e não bloqueia toques (some sozinho).
 * "microfonia": pisca vermelho/branco e só some com o toque do operador.
 */
export default function AlertaTela({ tipo, texto, onToque }) {
  useEffect(() => {
    navigator.vibrate?.(tipo === "microfonia" ? [400, 150, 400, 150, 400] : [200, 100, 200]);
  }, [tipo, texto]);

  return (
    <div
      data-testid="alerta"
      role="alert"
      className={`alerta ${tipo}`}
      onClick={tipo === "microfonia" ? onToque : undefined}
    >
      {texto && <span className="alerta-texto">{texto}</span>}
      {tipo === "microfonia" && <span className="alerta-dica">Toque para confirmar</span>}
    </div>
  );
}
