import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase.js";

/**
 * true quando o aparelho fala com o servidor: navigator.onLine e o
 * snapshot do próprio aparelho vindo do servidor (não do cache).
 */
export function useConexao(uid) {
  const [online, setOnline] = useState(() => navigator.onLine);
  const [servidor, setServidor] = useState(true);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      doc(db, "aparelhos", uid),
      { includeMetadataChanges: true },
      (s) => setServidor(!s.metadata.fromCache),
      () => setServidor(false)
    );
  }, [uid]);
  return online && servidor;
}
