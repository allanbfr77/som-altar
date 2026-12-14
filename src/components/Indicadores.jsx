/** Selo do papel deste aparelho + conexão + estado do outro lado (online verde / offline vermelho). */
export default function Indicadores({ papel, conectado, outroOnline, outroRotulo }) {
  return (
    <div className="indicadores">
      {papel && <span className={`papel-selo selo-${papel.toLowerCase()}`}>{papel}</span>}
      <span className={`estado ${conectado ? "ok" : "erro"}`}>
        <i className="ponto" aria-hidden="true" />
        {conectado ? "Conectado" : "Sem conexão"}
      </span>
      {outroRotulo && (
        <span className="outro">
          {outroRotulo}: <b className={outroOnline ? "ok" : "erro"}>{outroOnline ? "online" : "offline"}</b>
        </span>
      )}
    </div>
  );
}
