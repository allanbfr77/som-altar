/**
 * Cartão de uma fonte (microfone, instrumento ou geral), na cor dela.
 * Usado pelo ministrante (escolher a fonte) e pelo operador (mapa do palco).
 */
export default function CartaoFonte({ fonte, titulo, subtitulo, destaque, linhas = [], aceso = true, classe = "", onClick, disabled }) {
  return (
    <button
      type="button"
      className={`cartao ${aceso ? "aceso" : "apagado"} ${classe}`}
      style={{ "--cor": fonte.cor }}
      onClick={onClick}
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
