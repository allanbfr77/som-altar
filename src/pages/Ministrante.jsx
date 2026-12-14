import { useEffect, useRef, useState } from "react";
import { ouvirSessaoAtiva } from "../services/sessoes.js";
import { ouvirFontes } from "../services/fontes.js";
import { ouvirAparelhos } from "../services/aparelhos.js";
import { ouvirMeusPedidos, enviarToque } from "../services/pedidos.js";
import { useConexao } from "../hooks/useConexao.js";
import { useWakeLock } from "../hooks/useWakeLock.js";
import { useAgora } from "../hooks/useAgora.js";
import { estaExpirado, deveSumir, rotuloPedido } from "../domain/pedidos.js";
import { estaOnline } from "../domain/presenca.js";
import CartaoFonte from "../components/CartaoFonte.jsx";
import PainelAcoes, { ACOES_PA } from "../components/PainelAcoes.jsx";
import BotaoSair from "../components/BotaoSair.jsx";
import Indicadores from "../components/Indicadores.jsx";

const PAINEL_ABERTO_MS = 5000;
const FEITO_VISIVEL_MS = 3000;
const ABAS = [
  { id: "voz", rotulo: "VOZES" },
  { id: "instrumento", rotulo: "INSTRUMENTOS" },
  { id: "geral", rotulo: "GERAL" },
];

/** Linhas de status dos pedidos do ministrante para uma fonte. */
function linhasDaFonte(pedidos, fonteId, agora) {
  const linhas = [];
  for (const p of pedidos) {
    if (p.fonteId !== fonteId || p.status === "anulado") continue;
    if (p.status === "feito") {
      if (agora - (p.feitoEm ?? p.atualizadoEm) < FEITO_VISIVEL_MS) linhas.push({ texto: "✓ Feito", classe: "feito" });
    } else if (!estaExpirado(p, agora)) {
      linhas.push({ texto: `Enviado: ${rotuloPedido(p)}`, classe: "enviado" });
    } else if (!deveSumir(p, agora)) {
      linhas.push({ texto: "Expirou", classe: "expirado" });
    }
  }
  return linhas;
}

export default function Ministrante({ uid, aparelho }) {
  const [sessao, setSessao] = useState(undefined);
  const [fontes, setFontes] = useState([]);
  const [aparelhos, setAparelhos] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [aba, setAba] = useState("voz");
  const [selecionada, setSelecionada] = useState(null);
  const [falha, setFalha] = useState("");
  const timerPainel = useRef(null);

  const conectado = useConexao(uid);
  const agora = useAgora(1000);
  useWakeLock(true);

  useEffect(() => ouvirSessaoAtiva(setSessao), []);
  useEffect(() => ouvirFontes(setFontes), []);
  useEffect(() => ouvirAparelhos(setAparelhos), []);
  useEffect(() => {
    if (!sessao?.id) return;
    return ouvirMeusPedidos(sessao.id, uid, setPedidos);
  }, [sessao?.id, uid]);
  useEffect(() => () => clearTimeout(timerPainel.current), []);

  const operadorOnline = aparelhos.some((a) => a.papel === "operador" && a.status === "aprovado" && estaOnline(a.vistoEm, agora));
  const fonteMinistrante = fontes.find((f) => f.id === sessao?.ministranteFonteId);
  const retornoDestino = fonteMinistrante?.retorno ?? "pastor";

  async function enviar(fonte, toque) {
    if (!conectado || !sessao) return;
    clearTimeout(timerPainel.current);
    timerPainel.current = setTimeout(() => setSelecionada(null), PAINEL_ABERTO_MS);
    try {
      setFalha("");
      await enviarToque({
        sessaoId: sessao.id,
        toque: { fonteId: fonte.id, acao: toque.acao, sentido: toque.sentido },
        remetente: { uid, nome: aparelho.nome },
        retornoDestino,
      });
    } catch {
      setFalha("Falha ao enviar. Use sinal com a mão.");
    }
  }

  if (sessao === undefined) return <main className="tela centro">Carregando…</main>;

  const cabecalho = (
    <header className="topo">
      <Indicadores conectado={conectado} outroOnline={operadorOnline} outroRotulo="Operador" />
      {sessao && <span className="culto">{sessao.nomeCulto}</span>}
      <div className="topo-acoes"><BotaoSair uid={uid} /></div>
    </header>
  );

  if (!sessao) {
    return (
      <main className="tela">
        {cabecalho}
        <p className="aviso centro">Nenhum culto iniciado pelo operador</p>
      </main>
    );
  }

  const nomeDe = (f) => (f.tipo === "voz" ? sessao.atribuicoes?.[f.id] || "—" : f.nome);
  const daAba = fontes.filter((f) => f.ativa !== false && f.tipo === aba);
  const geral = fontes.find((f) => f.tipo === "geral");

  return (
    <main className="tela ministrante">
      {cabecalho}
      {!conectado && <p className="faixa faixa-erro">Sem conexão. Use sinal com a mão.</p>}
      {conectado && !operadorOnline && <p className="faixa faixa-aviso">Operador offline</p>}
      {falha && <p className="faixa faixa-erro">{falha}</p>}

      <nav className="abas" role="tablist">
        {ABAS.map((a) => (
          <button
            key={a.id}
            role="tab"
            aria-selected={aba === a.id}
            className={aba === a.id ? "ativa" : ""}
            onClick={() => {
              setAba(a.id);
              setSelecionada(null);
            }}
          >
            {a.rotulo}
          </button>
        ))}
      </nav>

      {aba !== "geral" && (
        <div className="grade-ministrante">
          {daAba.map((f) => (
            <CartaoFonte
              key={f.id}
              fonte={f}
              titulo={nomeDe(f)}
              subtitulo={f.tipo === "voz" ? f.nome : null}
              destaque={f.id === sessao.ministranteFonteId}
              linhas={linhasDaFonte(pedidos, f.id, agora)}
              classe={selecionada === f.id ? "selecionado" : ""}
              disabled={!conectado}
              onClick={() => setSelecionada(f.id)}
            />
          ))}
        </div>
      )}

      {aba !== "geral" && selecionada && (() => {
        const f = fontes.find((x) => x.id === selecionada);
        if (!f) return null;
        return (
          <PainelAcoes
            titulo={`${nomeDe(f)} · ${f.nome}`}
            cor={f.cor}
            disabled={!conectado}
            onAcao={(t) => enviar(f, t)}
            onFechar={() => setSelecionada(null)}
          />
        );
      })()}

      {aba === "geral" && geral && (
        <div className="geral">
          <button
            type="button"
            className="botao-microfonia"
            disabled={!conectado}
            onClick={() => enviar(geral, { acao: "microfonia", sentido: null })}
          >
            MICROFONIA
          </button>
          <div className="status-geral">
            {linhasDaFonte(pedidos, geral.id, agora).map((l, i) => (
              <span key={i} className={`cartao-linha ${l.classe}`}>{l.texto}</span>
            ))}
          </div>
          <PainelAcoes titulo="Som geral (PA)" cor={geral.cor} acoes={ACOES_PA} disabled={!conectado} onAcao={(t) => enviar(geral, t)} />
        </div>
      )}
    </main>
  );
}
