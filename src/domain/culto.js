/** Horários por turno (spec §4.4). */
export const HORARIOS = {
  "manhã": { inicio: 8, fim: 12 },
  noite: { inicio: 18, fim: 22 },
  "único": { inicio: 19, fim: 22 },
};
const ANTECEDENCIA_H = 2; // passagem de som
const TOLERANCIA_FIM_H = 1;

const pad = (n) => String(n).padStart(2, "0");
export const dataStr = (dt) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;

function montarCulto(data, turno, nome) {
  const [a, m, d] = data.split("-").map(Number);
  const h = HORARIOS[turno] || HORARIOS["único"];
  return {
    id: `${data}-${turno}`,
    data,
    turno,
    nome: nome || nomePadrao(new Date(a, m - 1, d), turno),
    inicio: new Date(a, m - 1, d, h.inicio, 0, 0),
    fim: new Date(a, m - 1, d, h.fim, 0, 0),
  };
}

function nomePadrao(dt, turno) {
  if (dt.getDay() === 0) return turno === "manhã" ? "Domingo manhã" : "Domingo noite";
  if (dt.getDay() === 3) return "Quarta";
  return "Culto";
}

/** Cultos de um dia: regulares + extras (extra no mesmo turno substitui o nome). */
function cultosDoDia(dt, extras) {
  const data = dataStr(dt);
  const porTurno = new Map();
  if (dt.getDay() === 0) {
    porTurno.set("manhã", null);
    porTurno.set("noite", null);
  }
  if (dt.getDay() === 3) porTurno.set("único", null);
  for (const e of extras) if (e.data === data) porTurno.set(e.turno || "único", e.nome || null);
  return [...porTurno.entries()]
    .map(([turno, nome]) => montarCulto(data, turno, nome))
    .sort((x, y) => x.inicio - y.inicio);
}

export function listarCultosDoMes(mes, extras = []) {
  const [a, m] = mes.split("-").map(Number);
  const dias = new Date(a, m, 0).getDate();
  const lista = [];
  for (let d = 1; d <= dias; d++) lista.push(...cultosDoDia(new Date(a, m - 1, d), extras));
  return lista;
}

/** Culto em andamento (com janela de passagem de som e tolerância) e o próximo. */
export function cultoAtual(agora, extras = []) {
  const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  let atual = null;
  for (const c of cultosDoDia(hoje, extras)) {
    const ini = c.inicio.getTime() - ANTECEDENCIA_H * 3600e3;
    const fim = c.fim.getTime() + TOLERANCIA_FIM_H * 3600e3;
    if (agora >= ini && agora <= fim) atual = c;
  }
  let proximo = null;
  for (let i = 0; i < 60 && !proximo; i++) {
    const dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + i);
    proximo = cultosDoDia(dia, extras).find((c) => c.inicio > agora && c.id !== atual?.id) || null;
  }
  return { atual, proximo };
}
