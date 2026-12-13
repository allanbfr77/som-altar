import {
  collection, deleteDoc, doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc,
} from "firebase/firestore";
import { auth, db, registrarHoraServidor } from "../firebase.js";
import { HEARTBEAT_MS } from "../domain/presenca.js";
import { paraObjeto } from "./util.js";

const uidAtual = () => auth.currentUser?.uid;

export function registrarAparelho({ papel, nome }) {
  return setDoc(doc(db, "aparelhos", uidAtual()), {
    papel,
    nome: nome.trim().toUpperCase(),
    status: "pendente",
    criadoEm: serverTimestamp(),
  });
}

/** Primeiro operador: ativado com o código guardado em config/ativacao. */
export function ativarOperador({ nome, codigo }) {
  return setDoc(doc(db, "aparelhos", uidAtual()), {
    papel: "operador",
    nome: nome.trim().toUpperCase(),
    status: "aprovado",
    codigoAtivacao: String(codigo).trim(),
    criadoEm: serverTimestamp(),
    aprovadoEm: serverTimestamp(),
  });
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
  return onSnapshot(
    doc(db, "aparelhos", uid),
    (s) => cb(s.exists() ? paraObjeto(s) : null),
    (e) => (erro ? erro(e) : cb(null))
  );
}

export function ouvirAparelhos(cb) {
  return onSnapshot(collection(db, "aparelhos"), (s) => cb(s.docs.map(paraObjeto)), () => cb([]));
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
