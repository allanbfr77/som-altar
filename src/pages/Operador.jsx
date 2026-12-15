import { useEffect, useMemo, useRef, useState } from "react";
import { ouvirSessaoAtiva } from "../services/sessoes.js";
import { ouvirFontes, semearFontesSeVazio } from "../services/fontes.js";
import { ouvirAparelhos } from "../services/aparelhos.js";
import { ouvirPedidosPendentes, marcarFeito } from "../services/pedidos.js";
import { useConexao } from "../hooks/useConexao.js";
import { useWakeLock } from "../hooks/useWakeLock.js";
import { useInclinacao } from "../hooks/useInclinacao.js";
import { useAgora } from "../hooks/useAgora.js";
import { estaExpirado, deveSumir, rotuloPedido } from "../domain/pedidos.js";
import { estaOnline } from "../domain/presenca.js";
import CartaoFonte from "../components/CartaoFonte.jsx";
import AlertaTela from "../components/AlertaTela.jsx";
import BotaoBrilho from "../components/BotaoBrilho.jsx";
import Indicadores from "../components/Indicadores.jsx";
import PrepararCulto from "./PrepararCulto.jsx";
import Configuracao from "./Configuracao.jsx";

const PISCA_MS = 3000;

export default function Operador({ uid, aparelho }) {
  const [sessao, setSessao] = useState(undefined);
  const [fontes, setFontes] = useState(null); // null = ainda não carregou
  const [aparelhos, setAparelhos] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [tela, setTela] = useState("palco");
  const [alerta, setAlerta] = useState(null); // {tipo, texto, pedido?}
  const [escolha, setEscolha] = useState(null); // pedidos a escolher
  const vistos = useRef(new Map());
  const timerAlerta = useRef(null);

  const conectado = useConexao(uid);
  const agora = useAgora(1000);
  useWakeLock(true);
  useInclinacao();

  // Primeira vez: cria as fontes padrão quando a lista chega vazia.
  useEffect(() => {
    if (fontes && fontes.length === 0) semearFontesSeVazio().catch(() => {});
  }, [fontes]);
  useEffect(() => ouvirSessaoAtiva(setSessao), []);
  useEffect(() => ouvirFontes(setFontes), []);
  useEffect(() => ouvirAparelhos(setAparelhos), []);
  useEffect(() => {
    vistos.current = new Map();
    if (!sessao?.id) return setPedidos([]);
    return ouvirPedidosPendentes(sessao.id, setPedidos);
  }, [sessao?.id]);
  useEffect(() => () => clearTimeout(timerAlerta.current), []);

  // Dispara alerta para pedido novo ou acumulado.
  useEffect(() => {
    const t = Date.now();
    let novo = null;
    let microfonia = null;
    for (const p of pedidos) {
      const visto = vistos.current.get(p.id);
      if (visto === undefined || p.atualizadoEm > visto) {
        vistos.current.set(p.id, p.atualizadoEm);
        if (estaExpirado(p, agora)) continue;
        if (p.acao === "microfonia") microfonia = p;
        else novo = p;
      }
    }
    if (microfonia) {
      clearTimeout(timerAlerta.current);
      setAlerta({ tipo: "microfonia", texto: "MICROFONIA", pedido: microfonia });
    } else if (novo) {
      setAlerta((a) => (a?.tipo === "microfonia" ? a : { tipo: "normal", texto: null, t }));
      clearTimeout(timerAlerta.current);
      timerAlerta.current = setTimeout(
        () => setAlerta((a) => (a?.tipo === "normal" ? null : a)),
        PISCA_MS
      );
    }
    // Microfonia resolvida em outro lugar: tira o alerta.
    setAlerta((a) =>
      a?.tipo === "microfonia" && !pedidos.some((p) => p.id === a.pedido.id) ? null : a
    );
  }, [pedidos]); // eslint-disable-line react-hooks/exhaustive-deps

  const visiveis = useMemo(() => pedidos.filter((p) => !deveSumir(p, agora)), [pedidos, agora]);
  const maisAntigo = useMemo(() => {
    const ativos = visiveis.filter((p) => !estaExpirado(p, agora));
    if (ativos.length < 2) return null;
    return ativos.reduce((a, b) => (b.criadoEm < a.criadoEm ? b : a));
  }, [visiveis, agora]);

  const pendentes = aparelhos.filter((a) => a.status === "pendente").length;
  const ministranteOnline = aparelhos.some(
    (a) => a.papel === "ministrante" && a.status === "aprovado" && estaOnline(a.vistoEm, agora)
  );

  async function feito(p) {
    setEscolha(null);
    try {
      return await marcarFeito(sessao.id, p.id, p.atualizadoEm);
    } catch {
      return false; // sem conexão: o cartão continua aceso
    }
  }

  function tocarCartao(fonteId) {
    const daFonte = visiveis.filter((p) => p.fonteId === fonteId);
    if (daFonte.length === 0) return;
    if (daFonte.length === 1) return feito(daFonte[0]);
    setEscolha(daFonte);
  }

  if (sessao === undefined || !fontes) return <main className="tela centro">Carregando…</main>;
  if (tela === "config") {
    return <Configuracao uid={uid} sessao={sessao} fontes={fontes} aparelhos={aparelhos} onVoltar={() => setTela("palco")} />;
  }
  if (!sessao || tela === "preparar") {
    return <PrepararCulto uid={uid} sessao={sessao} fontes={fontes} onPronto={() => setTela("palco")} onConfig={() => setTela("config")} />;
  }

  const nomeDe = (f) => (f.tipo === "voz" ? sessao.atribuicoes?.[f.id] || "—" : f.nome);
  const ativas = fontes.filter((f) => f.ativa !== false);
  const vozes = ativas.filter((f) => f.tipo === "voz");
  const outras = ativas.filter((f) => f.tipo !== "voz");

  const renderCartao = (f) => {
    const daFonte = visiveis.filter((p) => p.fonteId === f.id);
    const aceso = daFonte.some((p) => !estaExpirado(p, agora));
    const linhas = daFonte.flatMap((p) => {
      const exp = estaExpirado(p, agora);
      const seg = Math.max(0, Math.round((agora - p.atualizadoEm) / 1000));
      return [
        { texto: rotuloPedido(p), classe: exp ? "pedido expirado" : "pedido" },
        { texto: `${exp ? "expirado · " : ""}há ${seg} s · ${p.remetenteNome}`, classe: "tempo" },
      ];
    });
    return (
      <CartaoFonte
        key={f.id}
        fonte={f}
        titulo={nomeDe(f)}
        subtitulo={f.tipo === "voz" ? f.nome : null}
        destaque={f.id === sessao.ministranteFonteId}
        aceso={aceso}
        linhas={linhas}
        classe={`operador ${maisAntigo && daFonte.includes(maisAntigo) ? "mais-antigo" : ""} ${
          daFonte.some((p) => p.acao === "microfonia" && !estaExpirado(p, agora)) ? "microfonia-ativa" : ""
        }`}
        onClick={() => tocarCartao(f.id)}
      />
    );
  };

  return (
    <main className="tela operador">
      <header className="topo">
        <Indicadores papel="Operador" conectado={conectado} outroOnline={ministranteOnline} outroRotulo="Ministrante" />
        <span className="culto">{sessao.nomeCulto}</span>
        <div className="topo-acoes">
          <BotaoBrilho />
          <button type="button" className="link" onClick={() => setTela("preparar")}>Culto</button>
          <button type="button" className={`link ${pendentes ? "destaque-link" : ""}`} onClick={() => setTela("config")}>
            {pendentes ? `Configuração (${pendentes} aguardando)` : "Configuração"}
          </button>
        </div>
      </header>

      <div className="mapa">{vozes.map(renderCartao)}</div>
      <p className="rotulo-secao">INSTRUMENTOS E GERAL</p>
      <div className="mapa">{outras.map(renderCartao)}</div>

      {escolha && (
        <div className="escolha" role="dialog" aria-label="Qual pedido foi feito?">
          {escolha.map((p) => (
            <button key={p.id} type="button" className="botao-grande" onClick={() => feito(p)}>
              FEITO: {rotuloPedido(p)}
            </button>
          ))}
          <button type="button" className="link" onClick={() => setEscolha(null)}>Cancelar</button>
        </div>
      )}

      {alerta && (
        <AlertaTela
          tipo={alerta.tipo}
          texto={alerta.texto}
          onToque={async () => {
            const p = alerta.pedido;
            setAlerta(null);
            if (!p) return;
            if (!(await feito(p))) {
              // Não confirmou (pedido mudou ou sem conexão): volta o alerta.
              const atual = pedidos.find((x) => x.id === p.id) || p;
              setAlerta({ tipo: "microfonia", texto: "MICROFONIA", pedido: atual });
            }
          }}
        />
      )}
    </main>
  );
}
