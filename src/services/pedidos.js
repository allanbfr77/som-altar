import {
  collection, doc, getDocs, onSnapshot, query, runTransaction, serverTimestamp,
  setDoc, updateDoc, where,
} from "firebase/firestore";
import { db, agoraServidor } from "../firebase.js";
import { aplicarToque, chaveAcao, estaExpirado } from "../domain/pedidos.js";
import { paraObjeto, ouvirResiliente } from "./util.js";

const colPedidos = (sessaoId) => collection(db, "sessoes", sessaoId, "pedidos");

// Toques do mesmo aparelho são processados em fila: dois toques rápidos
// acumulam no mesmo pedido em vez de criar dois (Review Focus 1).
let fila = Promise.resolve();

async function processarToque({ sessaoId, toque, remetente, retornoDestino }) {
  const q = query(
    colPedidos(sessaoId),
    where("remetenteUid", "==", remetente.uid),
    where("fonteId", "==", toque.fonteId),
    where("acao", "==", chaveAcao(toque.acao)),
    where("status", "==", "pendente")
  );
  const agora = agoraServidor();
  const ativos = (await getDocs(q)).docs
    .map(paraObjeto)
    .filter((p) => !estaExpirado(p, agora))
    .sort((a, b) => b.atualizadoEm - a.atualizadoEm);
  const ativo = ativos[0] || null;
  const r = aplicarToque(ativo, toque);

  if (r.op === "criar") {
    await setDoc(doc(colPedidos(sessaoId)), {
      fonteId: toque.fonteId,
      acao: toque.acao,
      sentido: toque.sentido ?? null,
      intensidade: 1,
      retornoDestino: toque.acao === "retorno" ? retornoDestino ?? null : null,
      remetenteUid: remetente.uid,
      remetenteNome: remetente.nome,
      status: "pendente",
      criadoEm: serverTimestamp(),
      atualizadoEm: serverTimestamp(),
    });
    return "criado";
  }
  const ref = doc(colPedidos(sessaoId), ativo.id);
  if (r.op === "anular") {
    await updateDoc(ref, { status: "anulado", atualizadoEm: serverTimestamp() });
    return "anulado";
  }
  await updateDoc(ref, { intensidade: r.intensidade, atualizadoEm: serverTimestamp() });
  return "atualizado";
}

/** @returns {Promise<"criado"|"atualizado"|"anulado">} */
export function enviarToque(args) {
  const p = fila.then(() => processarToque(args));
  fila = p.catch(() => {});
  return p;
}

/** Marca FEITO só se o pedido ainda é o que o operador viu (Review Focus 3). */
export async function marcarFeito(sessaoId, pedidoId, atualizadoEmVisto) {
  const ref = doc(colPedidos(sessaoId), pedidoId);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return false;
    const p = paraObjeto(snap);
    if (p.status !== "pendente" || p.atualizadoEm !== atualizadoEmVisto) return false;
    tx.update(ref, { status: "feito", feitoEm: serverTimestamp() });
    return true;
  });
}

export function ouvirPedidosPendentes(sessaoId, cb) {
  const q = query(colPedidos(sessaoId), where("status", "==", "pendente"));
  return ouvirResiliente((aoErro) => onSnapshot(q, (s) => cb(s.docs.map(paraObjeto)), aoErro));
}

export function ouvirMeusPedidos(sessaoId, uid, cb) {
  const q = query(colPedidos(sessaoId), where("remetenteUid", "==", uid));
  return ouvirResiliente((aoErro) => onSnapshot(q, (s) => cb(s.docs.map(paraObjeto)), aoErro));
}

export async function historico(sessaoId) {
  const s = await getDocs(colPedidos(sessaoId));
  return s.docs.map(paraObjeto).sort((a, b) => a.criadoEm - b.criadoEm);
}
