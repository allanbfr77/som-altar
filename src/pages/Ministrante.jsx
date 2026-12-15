import { useEffect, useRef, useState } from "react";
import { ouvirSessaoAtiva } from "../services/sessoes.js";
import { ouvirFontes } from "../services/fontes.js";
import { ouvirAparelhos } from "../services/aparelhos.js";
import { ouvirMeusPedidos, enviarToque } from "../services/pedidos.js";
import { useConexao } from "../hooks/useConexao.js";
import { useWakeLock } from "../hooks/useWakeLock.js";
import { useInclinacao } from "../hooks/useInclinacao.js";
import { useAgora } from "../hooks/useAgora.js";
import { useColunas } from "../hooks/useColunas.js";
import { vibrar } from "../util/vibrar.js";
import { estaExpirado, deveSumir, rotuloPedido } from "../domain/pedidos.js";
import { estaOnline } from "../domain/presenca.js";
import CartaoFonte from "../components/CartaoFonte.jsx";
import PainelAcoes, { ACOES_PA } from "../components/PainelAcoes.jsx";
import BotaoBrilho from "../components/BotaoBrilho.jsx";
import BotaoSair from "../components/BotaoSair.jsx";
import Indicadores from "../components/Indicadores.jsx";

const AVISO_ENVIADO_MS = 2500;
const FEITO_VISIVEL_MS = 3000;
const ABAS = [
  { id: "voz", rotulo: "VOZES" },
  { id: "instrumento", rotulo: "INSTRUM.", nome: "INSTRUMENTOS" },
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

/** Intensidade (0..1) do pedido ainda ativo de uma fonte, para o medidor do bloco. */
function nivelDaFonte(pedidos, fonteId, agora) {
  const ativos = pedidos.filter((p) => p.fonteId === fonteId && p.status === "pendente" && !estaExpirado(p, agora));
  return ativos.length ? Math.max(...ativos.map((p) => p.intensidade || 0)) / 3 : 0;
}

export default function Ministrante({ uid, aparelho }) {
  const [sessao, setSessao] = useState(undefined);
  const [fontes, setFontes] = useState([]);
  const [aparelhos, setAparelhos] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [aba, setAba] = useState("voz");
  const [selecionada, setSelecionada] = useState(null);
  const [falha, setFalha] = useState("");
  const [enviado, setEnviado] = useState(null); // {titulo, detalhe}
  const timerAviso = useRef(null);

  const conectado = useConexao(uid);
  const agora = useAgora(1000);
  useWakeLock(true);
  useInclinacao();
  const colunas = useColunas();

  useEffect(() => ouvirSessaoAtiva(setSessao), []);
  useEffect(() => ouvirFontes(setFontes), []);
  useEffect(() => ouvirAparelhos(setAparelhos), []);
  useEffect(() => {
    if (!sessao?.id) return;
    return ouvirMeusPedidos(sessao.id, uid, setPedidos);
  }, [sessao?.id, uid]);
  useEffect(() => () => clearTimeout(timerAviso.current), []);

  const operadorOnline = aparelhos.some((a) => a.papel === "operador" && a.status === "aprovado" && estaOnline(a.vistoEm, agora));
  const fonteMinistrante = fontes.find((f) => f.id === sessao?.ministranteFonteId);
  const retornoDestino = fonteMinistrante?.retorno ?? "pastor";

  async function enviar(fonte, toque) {
    if (!conectado || !sessao) return;
    vibrar();
    // Fecha o painel na hora e mostra "enviado" por um instante (some sozinho).
    setSelecionada(null);
    clearTimeout(timerAviso.current);
    const detalhe = `${fonte.tipo === "voz" ? sessao.atribuicoes?.[fonte.id] || fonte.nome : fonte.nome} · ${
      toque.acao === "microfonia" ? "MICROFONIA" : `${toque.acao.toUpperCase()} ${toque.sentido === "+" ? "+" : "\u2212"}`
    }`;
    setEnviado({ titulo: "Comando enviado", detalhe });
    timerAviso.current = setTimeout(() => setEnviado(null), AVISO_ENVIADO_MS);
    try {
      setFalha("");
      await enviarToque({
        sessaoId: sessao.id,
        toque: { fonteId: fonte.id, acao: toque.acao, sentido: toque.sentido },
        remetente: { uid, nome: aparelho.nome },
        retornoDestino,
      });
    } catch {
      clearTimeout(timerAviso.current);
      setEnviado(null);
      setFalha("Falha ao enviar. Use sinal com a mão.");
    }
  }

  if (sessao === undefined) return <main className="tela centro">Carregando…</main>;

  const cabecalho = (
    <header className="topo">
      <Indicadores papel="Ministrante" conectado={conectado} outroOnline={operadorOnline} outroRotulo="Operador" />
      {sessao && <span className="culto">{sessao.nomeCulto}</span>}
      <div className="topo-acoes"><BotaoBrilho /><BotaoSair uid={uid} /></div>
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
  // Na aba Vozes o bloco em uso ocupa 2 colunas; se o último deixar um buraco na linha, ele estica até o fim.
  const COLUNAS = colunas;
  const larguras = daAba.map((f) => (aba === "voz" && nomeDe(f) !== "—" ? 2 : 1));
  let usadas = 0;
  larguras.forEach((l) => { usadas = (usadas % COLUNAS) + l > COLUNAS ? l : (usadas % COLUNAS) + l; });
  const sobra = daAba.length ? (COLUNAS - (usadas % COLUNAS)) % COLUNAS : 0;

  return (
    <main className="tela ministrante">
      {cabecalho}
      {!conectado && <p className="faixa faixa-erro">Sem conexão. Use sinal com a mão.</p>}
      {falha && <p className="faixa faixa-erro">{falha}</p>}
      {enviado && (
        <div className="toast-enviado" role="status" aria-live="polite">
          <span className="toast-check" aria-hidden="true">✓</span>
          <span><b>{enviado.titulo}</b><small>{enviado.detalhe}</small></span>
        </div>
      )}

      <section className={`titulo-bloco ${aba === "voz" ? "" : "simples"}`}>
        <h1 className="titulo-doto">{ABAS.find((a) => a.id === aba)?.nome || ABAS.find((a) => a.id === aba)?.rotulo}</h1>
        <p key={operadorOnline ? "on" : "off"} className={`estado-op ${operadorOnline ? "on" : "off"}`} role={operadorOnline ? undefined : "alert"}>
          <i aria-hidden="true" />
          <span>{operadorOnline ? "Operador online" : "Operador offline"}</span>
        </p>
        {aba === "voz" && (
          <p className="contagem">
            <b>{String(daAba.filter((f) => nomeDe(f) !== "—").length).padStart(2, "0")}/{String(daAba.length).padStart(2, "0")}</b>
            <small>em uso</small>
          </p>
        )}
      </section>

      <nav className="abas" role="tablist">
        {ABAS.map((a) => (
          <button
            key={a.id}
            role="tab"
            aria-label={a.nome || a.rotulo}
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
        <div className={`grade-ministrante ${aba === "voz" ? "cheia" : ""}`}>
          {daAba.map((f, i) => (
            <CartaoFonte
              key={f.id}
              fonte={f}
              titulo={nomeDe(f)}
              subtitulo={f.tipo === "voz" ? f.nome : null}
              destaque={f.id === sessao.ministranteFonteId}
              linhas={linhasDaFonte(pedidos, f.id, agora)}
              nivel={nivelDaFonte(pedidos, f.id, agora)}
              classe={`${selecionada === f.id ? "selecionado" : ""} ${i === daAba.length - 1 && sobra ? "fecha-linha" : ""}`}
              largura={i === daAba.length - 1 && sobra ? larguras[i] + sobra : undefined}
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
            aria-label="MICROFONIA"
            disabled={!conectado}
            onClick={() => enviar(geral, { acao: "microfonia", sentido: null })}
          >
            <span className="microfonia-titulo">MICROFONIA</span>
            <span className="microfonia-sub">Avisar a mesa agora</span>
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
