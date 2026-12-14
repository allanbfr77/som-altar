import {
  Timestamp, collection, doc, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp,
  updateDoc, where, writeBatch,
} from "firebase/firestore";
import { db, agoraServidor } from "../firebase.js";
import { paraObjeto, ouvirResiliente } from "./util.js";

const col = () => collection(db, "sessoes");
const UMA_HORA = 3600e3;

/** Sessão ativa e ainda dentro do prazo (null se não houver). */
export function ouvirSessaoAtiva(cb) {
  const q = query(col(), where("status", "==", "ativa"));
  return ouvirResiliente((aoErro) =>
    onSnapshot(
      q,
      (s) => {
        const agora = agoraServidor();
        const validas = s.docs.map(paraObjeto).filter((x) => x.encerraEm > agora);
        validas.sort((a, b) => b.iniciadaEm - a.iniciadaEm);
        cb(validas[0] || null);
      },
      aoErro
    )
  );
}

export async function iniciarSessao({ culto, atribuicoes, ministranteFonteId }) {
  const ativas = await getDocs(query(col(), where("status", "==", "ativa")));
  const b = writeBatch(db);
  for (const d of ativas.docs) if (d.id !== culto.id) b.update(d.ref, { status: "encerrada" });
  b.set(doc(db, "sessoes", culto.id), {
    data: culto.data,
    turno: culto.turno,
    nomeCulto: culto.nome,
    status: "ativa",
    atribuicoes,
    ministranteFonteId: ministranteFonteId || null,
    iniciadaEm: serverTimestamp(),
    encerraEm: Timestamp.fromMillis(new Date(culto.fim).getTime() + UMA_HORA),
  });
  await b.commit();
  return culto.id;
}

export function encerrarSessao(id) {
  return updateDoc(doc(db, "sessoes", id), { status: "encerrada" });
}

/**
 * "Limpar histórico": marca o momento da limpeza na sessão. O histórico passa a
 * mostrar só pedidos mais novos. Não apaga nada (as regras não permitem apagar pedidos).
 */
export function limparHistorico(id) {
  return updateDoc(doc(db, "sessoes", id), { historicoLimpoEm: serverTimestamp() });
}

export async function ultimaSessao() {
  const s = await getDocs(query(col(), orderBy("iniciadaEm", "desc"), limit(1)));
  return s.empty ? null : paraObjeto(s.docs[0]);
}
