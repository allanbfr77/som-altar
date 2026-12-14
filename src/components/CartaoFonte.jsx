/**
 * Cartão de uma fonte (microfone, instrumento ou geral), na cor dela.
 * Usado pelo ministrante (escolher a fonte) e pelo operador (mapa do palco).
 */
const INCLINACAO = 9; // graus

export default function CartaoFonte({ fonte, titulo, subtitulo, destaque, linhas = [], aceso = true, classe = "", onClick, disabled }) {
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
    e.currentTarget.style.setProperty("--rx", "0deg");
    e.currentTarget.style.setProperty("--ry", "0deg");
  }
  return (
    <button
      type="button"
      className={`cartao ${aceso ? "aceso" : "apagado"} ${classe}`}
      style={{ "--cor": fonte.cor }}
      onClick={onClick}
      onPointerDown={inclinar}
      onPointerMove={(e) => e.buttons && inclinar(e)}
      onPointerUp={soltar}
      onPointerLeave={soltar}
      onPointerCancel={soltar}
      disabled={disabled}
    >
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
