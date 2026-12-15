import { useBrilho } from "../hooks/useBrilho.js";

const comum = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", "aria-hidden": true };

/** Liga/desliga o brilho suave dos microfones. Discreto: só ícone; mostra "Suave" quando ligado. */
export default function BotaoBrilho() {
  const [brilho, alternar] = useBrilho();
  const suave = brilho === "suave";
  return (
    <button type="button" className={`botao-brilho ${suave ? "ligado" : ""}`} aria-label="Brilho suave" aria-pressed={suave} title="Brilho suave para ambiente escuro" onClick={alternar}>
      {suave ? (
        <svg {...comum}><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>
      ) : (
        <svg {...comum}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      )}
      {suave && <span>Suave</span>}
    </button>
  );
}
