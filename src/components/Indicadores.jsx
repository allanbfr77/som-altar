export default function Indicadores({ conectado, outroOnline, outroRotulo }) {
  return (
    <div className="indicadores">
      <span className={conectado ? "ok" : "erro"}>● {conectado ? "Conectado" : "Sem conexão"}</span>
      {outroRotulo && (
        <span className={outroOnline ? "ok" : "erro"}>
          {outroRotulo}: {outroOnline ? "online" : "offline"}
        </span>
      )}
    </div>
  );
}
