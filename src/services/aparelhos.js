import {
  collection, deleteDoc, doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc, writeBatch,
} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { auth, db, registrarHoraServidor } from "../firebase.js";
import { HEARTBEAT_MS } from "../domain/presenca.js";
import { paraObjeto, ouvirResiliente } from "./util.js";

const uidAtual = () => auth.currentUser?.uid;

export function registrarAparelho({ papel, nome }) {
  return setDoc(doc(db, "aparelhos", uidAtual()), {
    papel,
    nome: nome.trim().toUpperCase(),
    status: "pendente",
    criadoEm: serverTimestamp(),
  });
}

/**
 * Primeiro operador: ativado com o código de config/ativacao. O código vai
 * para ativacoes/{uid}, que ninguém consegue ler — nunca para o aparelho.
 */
export function ativarOperador({ nome, codigo }) {
  const uid = uidAtual();
  const b = writeBatch(db);
  b.set(doc(db, "ativacoes", uid), { codigo: String(codigo).trim() });
  b.set(doc(db, "aparelhos", uid), {
    papel: "operador",
    nome: nome.trim().toUpperCase(),
    status: "aprovado",
    criadoEm: serverTimestamp(),
    aprovadoEm: serverTimestamp(),
  });
  return b.commit();
}

export function aprovarAparelho(uid, nome) {
  const dados = { status: "aprovado", aprovadoEm: serverTimestamp(), aprovadoPor: uidAtual() };
  if (nome) dados.nome = nome.trim().toUpperCase();
  return updateDoc(doc(db, "aparelhos", uid), dados);
}

export function removerAparelho(uid) {
  return deleteDoc(doc(db, "aparelhos", uid));
}

export function ouvirAparelho(uid, cb, erro) {
  // pendenteEscrita: a aprovação local ainda não foi confirmada pelo servidor.
  // Erro na escuta (queda de rede) NÃO vira "aparelho inexistente": mantém o
  // último estado e assina de novo, para o app não voltar à tela inicial.
  return ouvirResiliente((aoErro) =>
    onSnapshot(
      doc(db, "aparelhos", uid),
      { includeMetadataChanges: true },
      (s) => cb(s.exists() ? { ...paraObjeto(s), pendenteEscrita: s.metadata.hasPendingWrites } : null),
      (e) => {
        erro?.(e);
        aoErro();
      }
    )
  );
}

export function ouvirAparelhos(cb) {
  return ouvirResiliente((aoErro) =>
    onSnapshot(collection(db, "aparelhos"), (s) => cb(s.docs.map(paraObjeto)), aoErro)
  );
}

/** Presença: grava vistoEm a cada 20 s e calibra o relógio com o do servidor. */
export function iniciarHeartbeat(uid) {
  const ref = doc(db, "aparelhos", uid);
  const bater = async () => {
    try {
      const local = Date.now();
      await updateDoc(ref, { vistoEm: serverTimestamp() });
      const s = await getDoc(ref);
      const v = s.data()?.vistoEm;
      if (v?.toMillis) registrarHoraServidor(v.toMillis(), local);
    } catch {
      /* offline ou removido: tenta de novo no próximo ciclo */
    }
  };
  bater();
  const id = setInterval(bater, HEARTBEAT_MS);
  return () => clearInterval(id);
}

/**
 * Sair: apaga o doc do aparelho (as regras já permitem ao dono; evita deixar
 * um aparelho aprovado órfão na lista do operador) e encerra a sessão anônima.
 * Se o apagamento falhar (offline), sai mesmo assim: o operador pode remover.
 */
export async function sairDoAparelho(uid, esperaMs = 4000) {
  try {
    await Promise.race([
      deleteDoc(doc(db, "aparelhos", uid)),
      new Promise((_, rej) => setTimeout(() => rej(new Error("tempo")), esperaMs)),
    ]);
  } catch {
    /* segue para o signOut */
  }
  await signOut(auth);
}
