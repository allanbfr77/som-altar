import { useState } from "react";
import { registrarAparelho, ativarOperador } from "../services/aparelhos.js";

/**
 * erroGlobal/onErro vêm do App: a ativação com código errado troca a tela
 * ("Confirmando acesso…") antes de o servidor recusar, desmontando esta tela.
 */
export default function Entrada({ erroGlobal = "", onErro = () => {} }) {
  const [papel, setPapel] = useState(null);
  const [nome, setNome] = useState("");
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    if (!nome.trim()) return setErro("Digite seu nome.");
    setErro("");
    onErro("");
    setEnviando(true);
    try {
      if (papel === "operador" && codigo.trim()) await ativarOperador({ nome: nome.trim(), codigo: codigo.trim() });
      else await registrarAparelho({ papel, nome: nome.trim() });
    } catch (e) {
      console.error("[entrada] falha ao registrar/ativar:", e?.code, e?.message);
      const ativando = papel === "operador" && codigo.trim();
      // "Código inválido" só quando o servidor recusou por permissão; outras falhas mostram o motivo.
      const msg = ativando && (!e?.code || e.code === "permission-denied")
        ? "Código inválido."
        : `Não foi possível enviar${e?.code ? ` (${e.code})` : ""}. Verifique a conexão.`;
      setErro(msg);
      onErro(msg);
    } finally {
      setEnviando(false);
    }
  }

  if (!papel) {
    return (
      <main className="tela entrada">
        <h1>Som do Palco</h1>
        <p className="ajuda">Comunicação entre o ministrante e a mesa de som.</p>
        {erroGlobal && <p className="erro-texto">{erroGlobal}</p>}
        <button className="botao-grande" onClick={() => setPapel("ministrante")}>Sou o ministrante</button>
        <button className="botao-grande secundario" onClick={() => setPapel("operador")}>Sou o operador</button>
        <details className="ajuda">
          <summary>Como instalar no celular</summary>
          <p><b>Android (Chrome):</b> menu ⋮ → "Adicionar à tela inicial".</p>
          <p><b>iPhone (Safari):</b> botão Compartilhar → "Adicionar à Tela de Início".</p>
        </details>
      </main>
    );
  }

  const ativando = papel === "operador" && codigo.trim();
  return (
    <main className="tela entrada">
      <h1>{papel === "ministrante" ? "Ministrante" : "Operador"}</h1>
      <form onSubmit={enviar} className="formulario">
        <label htmlFor="nome">Seu nome</label>
        <input id="nome" value={nome} onChange={(e) => setNome(e.target.value)} autoFocus />
        {papel === "operador" && (
          <>
            <label htmlFor="codigo">Código de ativação (opcional)</label>
            <input id="codigo" value={codigo} onChange={(e) => setCodigo(e.target.value)} inputMode="numeric" />
            <p className="ajuda">Sem código, outro operador precisa aprovar este aparelho.</p>
          </>
        )}
        {erro && <p className="erro-texto">{erro}</p>}
        <button className="botao-grande" type="submit" disabled={enviando}>
          {ativando ? "Ativar" : "Pedir acesso"}
        </button>
        <button type="button" className="link" onClick={() => setPapel(null)}>Voltar</button>
      </form>
    </main>
  );
}
