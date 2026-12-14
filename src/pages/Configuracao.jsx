import { useEffect, useState } from "react";
import { aprovarAparelho, removerAparelho } from "../services/aparelhos.js";
import { salvarFonte, removerFonte } from "../services/fontes.js";
import { ultimaSessao, encerrarSessao, limparHistorico } from "../services/sessoes.js";
import { historico } from "../services/pedidos.js";
import BotaoSair from "../components/BotaoSair.jsx";
import { rotuloPedido } from "../domain/pedidos.js";

const ABAS = ["Aparelhos", "Microfones", "Instrumentos", "Ordem", "Histórico"];
const VAGAS = ["MINISTRANTE", "BVOCAL 1", "BVOCAL 2", "BVOCAL 3", "BVOCAL 4"];
const STATUS = { pendente: "pendente", feito: "feito", anulado: "anulado" };
const hora = (ms) => new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function Confirmar({ texto, botao, onSim, onNao }) {
  return (
    <div className="escolha" role="dialog" aria-label={texto}>
      <p style={{ fontSize: 20, textAlign: "center" }}>{texto}</p>
      <button type="button" className="botao-grande" onClick={onSim}>{botao}</button>
      <button type="button" className="link" onClick={onNao}>Cancelar</button>
    </div>
  );
}

function Aparelhos({ uid, aparelhos }) {
  const [nomes, setNomes] = useState({});
  const [remover, setRemover] = useState(null);
  const lista = [...aparelhos].sort((a, b) => (a.status === "pendente" ? -1 : 0) - (b.status === "pendente" ? -1 : 0));
  return (
    <div className="lista">
      {lista.length === 0 && <p className="ajuda">Nenhum aparelho.</p>}
      {lista.map((a) => (
        <div key={a.id} data-testid="aparelho" className={`linha ${a.status === "pendente" ? "destaque" : ""}`}>
          <div className="info">
            {a.status === "pendente" ? (
              <input aria-label={`Nome do aparelho ${a.nome}`} value={nomes[a.id] ?? a.nome} onChange={(e) => setNomes((n) => ({ ...n, [a.id]: e.target.value }))} />
            ) : (
              <span>{a.nome}</span>
            )}
            <small>
              {a.papel === "operador" ? "Operador" : "Ministrante"} · {a.status === "pendente" ? "aguardando aprovação" : "aprovado"}
              {a.id === uid ? " · este aparelho" : ""}
            </small>
          </div>
          {a.status === "pendente" && (
            <button type="button" className="mini" onClick={() => aprovarAparelho(a.id, (nomes[a.id] ?? a.nome).trim())}>Aprovar</button>
          )}
          {a.id !== uid && (
            <button type="button" className="mini perigo" onClick={() => setRemover(a)}>Remover</button>
          )}
        </div>
      ))}
      {remover && (
        <Confirmar
          texto={`Remover o aparelho de ${remover.nome}? Ele precisará ser aprovado de novo.`}
          botao="Confirmar remoção"
          onSim={async () => {
            const id = remover.id;
            setRemover(null);
            await removerAparelho(id);
          }}
          onNao={() => setRemover(null)}
        />
      )}
    </div>
  );
}

function Microfones({ fontes }) {
  const vozes = fontes.filter((f) => f.tipo === "voz");
  return (
    <div className="lista">
      {vozes.map((f) => (
        <div key={f.id} className="linha" style={{ "--cor": f.cor }}>
          <span className="bolinha" />
          <div className="info" style={{ display: "grid", gap: 6 }}>
            <input aria-label={`Nome de ${f.nome}`} defaultValue={f.nome} onBlur={(e) => e.target.value.trim() && e.target.value !== f.nome && salvarFonte({ id: f.id, nome: e.target.value.trim() })} />
            <div style={{ display: "flex", gap: 6 }}>
              <select aria-label={`Retorno de ${f.nome}`} value={f.retorno || "pastor"} onChange={(e) => salvarFonte({ id: f.id, retorno: e.target.value })}>
                <option value="pastor">Retorno Pastor</option>
                <option value="musicos">Retorno Músicos</option>
              </select>
              <select aria-label={`Vaga de ${f.nome}`} value={f.vagaEscala || ""} onChange={(e) => salvarFonte({ id: f.id, vagaEscala: e.target.value || null })}>
                <option value="">Sem vaga</option>
                {VAGAS.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
              <input type="color" aria-label={`Cor de ${f.nome}`} value={f.cor} onChange={(e) => salvarFonte({ id: f.id, cor: e.target.value })} style={{ width: 52, padding: 2 }} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function Instrumentos({ fontes }) {
  const [novo, setNovo] = useState("");
  const inst = fontes.filter((f) => f.tipo === "instrumento");
  async function adicionar() {
    const nome = novo.trim().toUpperCase();
    if (!nome) return;
    const ordem = Math.max(-1, ...fontes.map((f) => f.ordem ?? 0)) + 1;
    await salvarFonte({ id: `inst-${Date.now()}`, tipo: "instrumento", nome, cor: "#bdc3c7", retorno: null, vagaEscala: null, padrao: null, ativa: true, ordem });
    setNovo("");
  }
  return (
    <div className="lista">
      {inst.map((f) => (
        <div key={f.id} className="linha">
          <div className="info">
            <input aria-label={`Nome de ${f.nome}`} defaultValue={f.nome} onBlur={(e) => e.target.value.trim() && e.target.value !== f.nome && salvarFonte({ id: f.id, nome: e.target.value.trim().toUpperCase() })} />
          </div>
          <button type="button" className="mini perigo" onClick={() => removerFonte(f.id)}>Remover</button>
        </div>
      ))}
      <div className="linha">
        <div className="info">
          <label htmlFor="novo-inst">Novo instrumento</label>
          <input id="novo-inst" value={novo} onChange={(e) => setNovo(e.target.value)} />
        </div>
        <button type="button" className="mini" onClick={adicionar}>Adicionar</button>
      </div>
    </div>
  );
}

function Ordem({ fontes }) {
  const lista = [...fontes].sort((a, b) => a.ordem - b.ordem);
  async function trocar(i, j) {
    const a = lista[i];
    const b = lista[j];
    if (!a || !b) return;
    await Promise.all([salvarFonte({ id: a.id, ordem: b.ordem }), salvarFonte({ id: b.id, ordem: a.ordem })]);
  }
  return (
    <div className="lista">
      <p className="ajuda">Arrume os cartões na mesma ordem dos canais da mesa.</p>
      {lista.map((f, i) => (
        <div key={f.id} className="linha" style={{ "--cor": f.cor }}>
          <span className="bolinha" />
          <div className="info">{f.nome}</div>
          <button type="button" className="mini" aria-label={`Subir ${f.nome}`} disabled={i === 0} onClick={() => trocar(i, i - 1)}>↑</button>
          <button type="button" className="mini" aria-label={`Descer ${f.nome}`} disabled={i === lista.length - 1} onClick={() => trocar(i, i + 1)}>↓</button>
        </div>
      ))}
    </div>
  );
}

function Historico({ sessao, fontes }) {
  const [dados, setDados] = useState(null);
  const [limpar, setLimpar] = useState(false);
  const [falha, setFalha] = useState("");
  useEffect(() => {
    (async () => {
      const s = sessao || (await ultimaSessao().catch(() => null));
      if (!s) return setDados({ nome: null, pedidos: [] });
      const todos = await historico(s.id).catch(() => []);
      const pedidos = todos.filter((p) => p.criadoEm > (s.historicoLimpoEm || 0));
      setDados({ id: s.id, nome: s.nomeCulto, pedidos });
    })();
  }, [sessao]);
  if (!dados) return <p className="ajuda">Carregando…</p>;
  const nomeFonte = (id) => fontes.find((f) => f.id === id)?.nome || id;
  return (
    <div className="lista">
      <p className="ajuda">{dados.nome ? `Pedidos do culto: ${dados.nome}` : "Nenhum culto ainda."}</p>
      {dados.pedidos.length > 0 && (
        <button type="button" className="mini perigo limpar-historico" onClick={() => setLimpar(true)}>Limpar histórico</button>
      )}
      {falha && <p className="erro-texto">{falha}</p>}
      {dados.nome && dados.pedidos.length === 0 && <p className="ajuda">Nenhum pedido no histórico.</p>}
      {limpar && (
        <Confirmar
          texto="Limpar o histórico deste culto? Os pedidos deixam de aparecer aqui."
          botao="Confirmar limpeza"
          onSim={async () => {
            setLimpar(false);
            try {
              setFalha("");
              await limparHistorico(dados.id);
              setDados((d) => ({ ...d, pedidos: [] }));
            } catch {
              setFalha("Não foi possível limpar. Verifique a conexão.");
            }
          }}
          onNao={() => setLimpar(false)}
        />
      )}
      {dados.pedidos.map((p) => (
        <div key={p.id} className="linha">
          <div className="info">
            <span>{hora(p.criadoEm)} · {nomeFonte(p.fonteId)} · {rotuloPedido(p)}</span>
            <small>{STATUS[p.status] || p.status} · {p.remetenteNome}</small>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Configuracao({ uid, sessao, fontes, aparelhos, onVoltar }) {
  const [aba, setAba] = useState("Aparelhos");
  const [encerrar, setEncerrar] = useState(false);
  const pendentes = aparelhos.filter((a) => a.status === "pendente").length;

  return (
    <main className="tela configuracao">
      <header className="topo">
        <h2 style={{ margin: 0 }}>Configuração</h2>
        <div className="topo-acoes">
          {sessao && <button type="button" className="link perigo-link" onClick={() => setEncerrar(true)}>Encerrar culto</button>}
          <button type="button" className="link" onClick={onVoltar}>Voltar</button>
          <BotaoSair uid={uid} />
        </div>
      </header>

      <nav className="abas" role="tablist">
        {ABAS.map((a) => (
          <button key={a} role="tab" aria-selected={aba === a} className={aba === a ? "ativa" : ""} onClick={() => setAba(a)}>
            {a}{a === "Aparelhos" && pendentes ? ` (${pendentes})` : ""}
          </button>
        ))}
      </nav>

      {aba === "Aparelhos" && <Aparelhos uid={uid} aparelhos={aparelhos} />}
      {aba === "Microfones" && <Microfones fontes={fontes} />}
      {aba === "Instrumentos" && <Instrumentos fontes={fontes} />}
      {aba === "Ordem" && <Ordem fontes={fontes} />}
      {aba === "Histórico" && <Historico sessao={sessao} fontes={fontes} />}

      {encerrar && (
        <Confirmar
          texto={`Encerrar o culto ${sessao.nomeCulto}?`}
          botao="Confirmar encerramento"
          onSim={async () => {
            setEncerrar(false);
            await encerrarSessao(sessao.id);
            onVoltar?.();
          }}
          onNao={() => setEncerrar(false)}
        />
      )}
    </main>
  );
}
