import {
  collection, deleteDoc, doc, getDocs, onSnapshot, orderBy, query, setDoc, writeBatch,
} from "firebase/firestore";
import { db } from "../firebase.js";
import { FONTES_PADRAO } from "../domain/fontesPadrao.js";
import { paraObjeto, ouvirResiliente } from "./util.js";

const col = () => collection(db, "fontes");

export function ouvirFontes(cb) {
  return ouvirResiliente((aoErro) =>
    onSnapshot(query(col(), orderBy("ordem")), (s) => cb(s.docs.map(paraObjeto)), aoErro)
  );
}

export function salvarFonte({ id, ...dados }) {
  return setDoc(doc(db, "fontes", id), dados, { merge: true });
}

export function removerFonte(id) {
  return deleteDoc(doc(db, "fontes", id));
}

/** Cria as fontes padrão na primeira vez. @returns {Promise<boolean>} se semeou */
export async function semearFontesSeVazio() {
  const s = await getDocs(col());
  if (!s.empty) return false;
  const b = writeBatch(db);
  for (const { id, ...f } of FONTES_PADRAO) b.set(doc(db, "fontes", id), f);
  await b.commit();
  return true;
}
