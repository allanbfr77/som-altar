import { collection, getDocs, query, where } from "firebase/firestore";
import { dbEscala } from "../firebaseEscala.js";

function exigirConfig() {
  if (!dbEscala) throw new Error("Projeto da escala não configurado (VITE_ESCALA_*).");
  return dbEscala;
}

/** Leitura única da escala do Louvor de um culto (~10 documentos). */
export async function lerEscalaLouvor({ data, turno }) {
  const db = exigirConfig();
  const s = await getDocs(
    query(
      collection(db, "escalas"),
      where("ministerioId", "==", "louvor"),
      where("data", "==", data),
      where("turno", "==", turno)
    )
  );
  return s.docs.map((d) => ({ pessoaNome: d.data().pessoaNome, funcao: d.data().funcao }));
}

/** Cultos extras do Louvor num mês "YYYY-MM". */
export async function lerCultosExtras(mes) {
  const db = exigirConfig();
  const s = await getDocs(
    query(collection(db, "cultos_extras"), where("ministerioId", "==", "louvor"), where("mes", "==", mes))
  );
  return s.docs.map((d) => ({ data: d.data().data, turno: d.data().turno || "único", nome: d.data().nome }));
}
