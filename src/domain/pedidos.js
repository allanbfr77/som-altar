export const EXPIRACAO_SEG = 120;
export const SUMIR_APOS_EXPIRAR_SEG = 60;
export const INTENSIDADE_MAX = 3;

const MENOS = "−"; // −

/** Agrupamento: um pedido ativo por fonte e tipo de ação. */
export function chaveAcao(acao) {
  return acao;
}

/**
 * Decide o efeito de um toque do ministrante sobre o pedido ativo
 * (pendente, não expirado) da mesma fonte e mesmo tipo de ação.
 */
export function aplicarToque(ativo, toque) {
  if (!ativo) return { op: "criar", intensidade: 1 };
  if (toque.acao === "microfonia") return { op: "atualizar", intensidade: 1 };
  if (ativo.sentido === toque.sentido) {
    return { op: "atualizar", intensidade: Math.min(INTENSIDADE_MAX, ativo.intensidade + 1) };
  }
  const nova = ativo.intensidade - 1;
  return nova <= 0 ? { op: "anular" } : { op: "atualizar", intensidade: nova };
}

export function estaExpirado(pedido, agoraMs, expSeg = EXPIRACAO_SEG) {
  return agoraMs - pedido.atualizadoEm > expSeg * 1000;
}

export function deveSumir(pedido, agoraMs) {
  return agoraMs - pedido.atualizadoEm > (EXPIRACAO_SEG + SUMIR_APOS_EXPIRAR_SEG) * 1000;
}

const NOME_ACAO = { volume: "VOLUME", retorno: "RETORNO", pa: "PA", microfonia: "MICROFONIA" };
const NOME_RETORNO = { pastor: "Pastor", musicos: "Músicos" };

export function simbolos(sentido, intensidade) {
  const s = sentido === "-" ? MENOS : "+";
  return s.repeat(intensidade);
}

export function rotuloPedido(pedido) {
  const nome = NOME_ACAO[pedido.acao] || pedido.acao.toUpperCase();
  if (pedido.acao === "microfonia") return nome;
  let r = `${nome} ${simbolos(pedido.sentido, pedido.intensidade)}`;
  if (pedido.acao === "retorno" && pedido.retornoDestino) {
    r += ` → ${NOME_RETORNO[pedido.retornoDestino] || pedido.retornoDestino}`;
  }
  return r;
}
