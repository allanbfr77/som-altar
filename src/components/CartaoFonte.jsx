/**
 * Cartão de uma fonte (microfone, instrumento ou geral), na cor dela.
 * Usado pelo ministrante (escolher a fonte) e pelo operador (mapa do palco).
 */
import { useState } from "react";

const INCLINACAO = 9; // graus

/** "semfio" | "fio" | null (instrumentos e geral não têm ícone de microfone). */
export function tipoMicrofone(fonte) {
  if (fonte.tipo !== "voz") return null;
  return /sem\s*fio/i.test(fonte.nome || "") || String(fonte.id).startsWith("sf-") ? "semfio" : "fio";
}

function IconeMicrofone({ tipo }) {
  return (
    <svg className={`cartao-icone ${tipo}`} viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor"
      strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="9" y="2" width="6" height="11" rx="3" fill="currentColor" fillOpacity=".25" />
      <path d="M6 10.5a6 6 0 0 0 12 0" />
      {tipo === "semfio" ? (
        <>
          <path d="M12 16.5V21" />
          <path d="M3.5 6.5a6.5 6.5 0 0 0 0 5M20.5 6.5a6.5 6.5 0 0 1 0 5" />
        </>
      ) : (
        <path d="M12 16.5v2c0 1.4 1.1 2.5 2.5 2.5H21" />
      )}
    </svg>
  );
}

export default function CartaoFonte({ fonte, titulo, subtitulo, destaque, linhas = [], aceso = true, classe = "", onClick, disabled }) {
  const [tocando, setTocando] = useState(false);
  const tipoMic = tipoMicrofone(fonte);
  // Efeito 3D: o cartão inclina na direção do toque/cursor.
  function inclinar(e) {
    if (disabled) return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--ry", `${(x * INCLINACAO * 2).toFixed(1)}deg`);
    el.style.setProperty("--rx", `${(-y * INCLINACAO * 2).toFixed(1)}deg`);
  }
  function soltar(e) {
    setTocando(false);
    e.currentTarget.style.setProperty("--rx", "0deg");
    e.currentTarget.style.setProperty("--ry", "0deg");
  }
  return (
    <button
      type="button"
      className={`cartao ${aceso ? "aceso" : "apagado"} ${tocando ? "tocando" : ""} ${tipoMic ? "com-icone" : ""} ${classe}`}
      style={{ "--cor": fonte.cor }}
      onClick={onClick}
      onPointerDown={(e) => { if (!disabled) setTocando(true); inclinar(e); }}
      onPointerMove={(e) => e.buttons && inclinar(e)}
      onPointerUp={soltar}
      onPointerLeave={soltar}
      onPointerCancel={soltar}
      disabled={disabled}
    >
      {tipoMic && <IconeMicrofone tipo={tipoMic} />}
      <span className="cartao-titulo">
        {String(titulo).replace(/\//g, "/\u200b")}
        {destaque ? " ★" : ""}
      </span>
      {subtitulo && <span className="cartao-sub">{subtitulo}</span>}
      {linhas.map((l, i) => (
        <span key={i} className={`cartao-linha ${l.classe || ""}`}>
          {l.texto}
        </span>
      ))}
    </button>
  );
}
