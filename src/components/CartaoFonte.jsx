import { useState } from "react";

/** "semfio" | "fio" | null (instrumentos e geral não têm orbe de microfone). */
export function tipoMicrofone(fonte) {
  if (fonte.tipo !== "voz") return null;
  return /sem\s*fio/i.test(fonte.nome || "") || String(fonte.id).startsWith("sf-") ? "semfio" : "fio";
}

function IconeMicrofone({ tipo, tamanho }) {
  if (tipo === "semfio") {
    return (
      <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.2"
        strokeLinejoin="round" aria-label="Sem fio" role="img">
        <circle cx="12" cy="7" r="5" />
        <path d="M9.6 13.6h4.8l-1.1 8.4h-2.6z" />
      </svg>
    );
  }
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.2"
      strokeLinejoin="round" aria-label="Com fio" role="img">
      <circle cx="10" cy="5.2" r="4" />
      <path d="M8.2 10.4h3.6l-.8 6.2H9z" />
      <path d="M10 16.6v1.6c0 3.4 8.5 1.2 8.5 4.2" fill="none" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Bloco de uma fonte (microfone, instrumento ou geral).
 * Usado pelo ministrante (escolher a fonte) e pelo operador (mapa do palco).
 * nivel: 0..1, preenche o medidor de pontos (intensidade do pedido ativo).
 */
export default function CartaoFonte({ fonte, titulo, subtitulo, destaque, linhas = [], aceso = true, classe = "", nivel = 0, onClick, disabled }) {
  const [tocando, setTocando] = useState(false);
  const tipoMic = tipoMicrofone(fonte);
  const livre = tipoMic && (titulo === "—" || !titulo);
  const compacto = classe.split(" ").includes("operador");
  const soltar = () => setTocando(false);

  return (
    <button
      type="button"
      className={[
        "cartao", aceso ? "aceso" : "apagado", tocando ? "tocando" : "",
        tipoMic ? "microfone" : "sem-orbe", tipoMic ? (livre ? "livre" : "em-uso") : "", classe,
      ].filter(Boolean).join(" ")}
      style={{ "--k": fonte.cor, "--w": `${Math.round(Math.min(1, Math.max(0, nivel)) * 100)}%` }}
      onClick={onClick}
      onPointerDown={() => !disabled && setTocando(true)}
      onPointerUp={soltar}
      onPointerLeave={soltar}
      onPointerCancel={soltar}
      disabled={disabled}
    >
      {tipoMic && (
        <span className="orbe" aria-hidden={false}>
          <IconeMicrofone tipo={tipoMic} tamanho={livre || compacto ? 30 : tipoMic === "semfio" ? 40 : 34} />
        </span>
      )}
      <span className="cartao-texto">
        <span className="cartao-titulo">{String(livre ? "Livre" : titulo).replace(/\//g, "/​")}</span>
        {subtitulo && <span className="cartao-sub">{subtitulo}</span>}
        {tipoMic && !livre && !compacto && <span className="medidor" aria-hidden="true" />}
        {linhas.map((l, i) => (
          <span key={i} className={`cartao-linha ${l.classe || ""}`}>{l.texto}</span>
        ))}
      </span>
      {destaque && <span className="cartao-estrela" role="img" aria-label="Microfone do ministrante">★</span>}
    </button>
  );
}
