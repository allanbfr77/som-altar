import { useState } from "react";
import { sairDoAparelho } from "../services/aparelhos.js";

/** Botão "Sair" com confirmação: desvincula o aparelho e volta à escolha de papel. */
export default function BotaoSair({ uid, recarregar = () => window.location.reload() }) {
  const [confirmando, setConfirmando] = useState(false);
  const [saindo, setSaindo] = useState(false);

  async function sair() {
    setSaindo(true);
    try {
      await sairDoAparelho(uid);
    } catch {
      /* sai mesmo assim */
    } finally {
      recarregar(); // novo login anônimo -> tela de escolha de papel
    }
  }

  return (
    <>
      <button type="button" className="link" onClick={() => setConfirmando(true)}>Sair</button>
      {confirmando && (
        <div className="escolha" role="dialog" aria-label="Sair deste aparelho">
          <p style={{ fontSize: 20, textAlign: "center" }}>Sair deste aparelho? Será preciso escolher o papel e, no caso do ministrante, ser aprovado de novo.</p>
          <button type="button" className="botao-grande" disabled={saindo} onClick={sair}>Confirmar saída</button>
          <button type="button" className="link" disabled={saindo} onClick={() => setConfirmando(false)}>Cancelar</button>
        </div>
      )}
    </>
  );
}
