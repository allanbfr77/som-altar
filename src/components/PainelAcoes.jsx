const MENOS = "\u2212";

export const ACOES_FONTE = [
  { acao: "volume", sentido: "+", rotulo: "VOLUME +" },
  { acao: "volume", sentido: "-", rotulo: `VOLUME ${MENOS}` },
  { acao: "retorno", sentido: "+", rotulo: "RETORNO +" },
  { acao: "retorno", sentido: "-", rotulo: `RETORNO ${MENOS}` },
];
export const ACOES_PA = [
  { acao: "pa", sentido: "+", rotulo: "PA +" },
  { acao: "pa", sentido: "-", rotulo: `PA ${MENOS}` },
];

export default function PainelAcoes({ titulo, cor, acoes = ACOES_FONTE, onAcao, onFechar, disabled }) {
  return (
    <section className="painel" style={{ "--cor": cor }} aria-label={`Ações de ${titulo}`}>
      <header className="painel-titulo">
        <span>{titulo}</span>
        {onFechar && (
          <button type="button" className="painel-fechar" onClick={onFechar} aria-label="Fechar">✕</button>
        )}
      </header>
      <div className="painel-botoes">
        {acoes.map((a) => (
          <button
            key={a.rotulo}
            type="button"
            className="botao-acao"
            disabled={disabled}
            onClick={() => onAcao({ acao: a.acao, sentido: a.sentido })}
          >
            {a.rotulo}
          </button>
        ))}
      </div>
    </section>
  );
}
