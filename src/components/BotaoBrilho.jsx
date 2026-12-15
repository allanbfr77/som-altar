import { useBrilho } from "../hooks/useBrilho.js";

/** Liga/desliga o brilho suave dos microfones (para ambiente escuro). */
export default function BotaoBrilho() {
  const [brilho, alternar] = useBrilho();
  const suave = brilho === "suave";
  return (
    <button type="button" className={`link brilho ${suave ? "ligado" : ""}`} aria-pressed={suave} onClick={alternar}>
      {suave ? "Brilho suave" : "Brilho forte"}
    </button>
  );
}
