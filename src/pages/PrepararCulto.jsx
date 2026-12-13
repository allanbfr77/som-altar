import { useEffect, useMemo, useState } from "react";
import { agoraServidor } from "../firebase.js";
import { lerEscalaLouvor, lerCultosExtras } from "../services/escalaExterna.js";
import { iniciarSessao, ultimaSessao } from "../services/sessoes.js";
import { cultoAtual, listarCultosDoMes } from "../domain/culto.js";
import { sugerirAtribuicoes, operadorDaEscala } from "../domain/atribuicao.js";

const mesDe = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;

export default function PrepararCulto({ sessao, fontes, onPronto, onConfig }) {
  const [extras, setExtras] = useState(null);
  const [cultoId, setCultoId] = useState(null);
  const [escala, setEscala] = useState([]);
  const [atrib, setAtrib] = useState({});
  const [ministranteFonteId, setMinistranteFonteId] = useState(null);
  const [aviso, setAviso] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  const vozes = useMemo(() => fontes.filter((f) => f.tipo === "voz" && f.ativa !== false), [fontes]);
  const agora = useMemo(() => new Date(agoraServidor()), []);

  // 1) Cultos extras do mês atual e do próximo.
  useEffect(() => {
    const prox = new Date(agora.getFullYear(), agora.getMonth() + 1, 1);
    Promise.all([lerCultosExtras(mesDe(agora)), lerCultosExtras(mesDe(prox))])
      .then(([a, b]) => setExtras([...a, ...b]))
      .catch(() => setExtras([]));
  }, [agora]);

  const { atual, proximo } = useMemo(() => (extras ? cultoAtual(agora, extras) : {}), [extras, agora]);
  const opcoes = useMemo(() => {
    if (!extras) return [];
    const prox = new Date(agora.getFullYear(), agora.getMonth() + 1, 1);
    return [...listarCultosDoMes(mesDe(agora), extras), ...listarCultosDoMes(mesDe(prox), extras)];
  }, [extras, agora]);

  useEffect(() => {
    if (extras && !cultoId) setCultoId(sessao?.id || atual?.id || proximo?.id || null);
  }, [extras, atual, proximo, sessao, cultoId]);

  const culto = opcoes.find((c) => c.id === cultoId) || (atual?.id === cultoId ? atual : null) || (proximo?.id === cultoId ? proximo : null);

  // 2) Escala do culto escolhido (ou a sessão ativa, ou a última configuração).
  useEffect(() => {
    if (!culto || vozes.length === 0) return;
    let cancelado = false;
    (async () => {
      setAviso("");
      if (sessao?.id === culto.id) {
        setAtrib({ ...sessao.atribuicoes });
        setMinistranteFonteId(sessao.ministranteFonteId);
        lerEscalaLouvor({ data: culto.data, turno: culto.turno }).then((e) => !cancelado && setEscala(e)).catch(() => {});
        return;
      }
      try {
        const e = await lerEscalaLouvor({ data: culto.data, turno: culto.turno });
        if (cancelado) return;
        setEscala(e);
        const s = sugerirAtribuicoes(vozes, e);
        setAtrib(s.atribuicoes);
        setMinistranteFonteId(s.ministranteFonteId);
      } catch {
        if (cancelado) return;
        setAviso("Não foi possível ler a escala. Usando a última configuração.");
        setEscala([]);
        const ult = await ultimaSessao().catch(() => null);
        const base = sugerirAtribuicoes(vozes, []);
        if (cancelado) return;
        setAtrib({ ...base.atribuicoes, ...(ult?.atribuicoes || {}) });
        setMinistranteFonteId(ult?.ministranteFonteId || base.ministranteFonteId);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [culto?.id, vozes.length]); // eslint-disable-line react-hooks/exhaustive-deps

  async function iniciar() {
    setSalvando(true);
    setErro("");
    try {
      const atribuicoes = {};
      for (const f of vozes) {
        const v = (atrib[f.id] || "").trim();
        atribuicoes[f.id] = v ? v.toUpperCase().replace(/^PASTOR$/, "Pastor") : null;
      }
      await iniciarSessao({ culto, atribuicoes, ministranteFonteId: fonteMinistrante });
      onPronto?.();
    } catch {
      setErro("Não foi possível iniciar. Verifique a conexão.");
    } finally {
      setSalvando(false);
    }
  }

  const nomesEscala = [...new Set(escala.filter((e) => e.funcao !== "MESA DE SOM").map((e) => e.pessoaNome))];
  const operador = operadorDaEscala(escala);
  const ativoMesmo = sessao?.id && sessao.id === cultoId;
  const fonteMinistrante =
    ministranteFonteId || vozes.find((f) => f.vagaEscala === "MINISTRANTE")?.id || vozes[0]?.id || null;

  return (
    <main className="tela preparar">
      <header className="topo">
        <h2 style={{ margin: 0 }}>Preparar culto</h2>
        <div className="topo-acoes">
          {sessao && <button type="button" className="link" onClick={onPronto}>Voltar ao palco</button>}
          <button type="button" className="link" onClick={onConfig}>Configuração</button>
        </div>
      </header>

      {!extras && <p className="ajuda">Carregando cultos…</p>}
      {extras && (
        <>
          {!atual && proximo && cultoId === proximo.id && <p className="ajuda">Nenhum culto agora. Próximo culto:</p>}
          <label className="formulario">
            <span>Culto</span>
            <select value={cultoId || ""} onChange={(e) => setCultoId(e.target.value)} aria-label="Culto">
              {[...new Map([atual, proximo, ...opcoes].filter(Boolean).map((c) => [c.id, c])).values()].map((c) => (
                <option key={c.id} value={c.id}>
                  {c.data.split("-").reverse().join("/")} · {c.nome}
                </option>
              ))}
            </select>
          </label>
        </>
      )}

      {aviso && <p className="faixa faixa-aviso">{aviso}</p>}
      {operador && <p className="ajuda">Mesa de som na escala: {operador}</p>}

      <datalist id="nomes-escala">
        {nomesEscala.map((n) => <option key={n} value={n} />)}
        <option value="Pastor" />
      </datalist>

      <div className="lista">
        {vozes.map((f) => (
          <div key={f.id} className="linha" style={{ "--cor": f.cor }}>
            <span className="bolinha" />
            <div className="info">
              <label htmlFor={`at-${f.id}`}>{f.nome}</label>
              <input
                id={`at-${f.id}`}
                list="nomes-escala"
                value={atrib[f.id] || ""}
                placeholder="(vazio)"
                onChange={(e) => setAtrib((a) => ({ ...a, [f.id]: e.target.value }))}
              />
            </div>
          </div>
        ))}
      </div>

      <label className="formulario">
        <span>Microfone do ministrante</span>
        <select value={fonteMinistrante || ""} onChange={(e) => setMinistranteFonteId(e.target.value)} aria-label="Microfone do ministrante">
          {vozes.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
        </select>
      </label>

      {erro && <p className="erro-texto">{erro}</p>}
      <button type="button" className="botao-grande" disabled={!culto || salvando} onClick={iniciar}>
        {ativoMesmo ? "Atualizar culto" : "Iniciar culto"}
      </button>
    </main>
  );
}
