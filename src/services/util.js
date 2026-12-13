/** Converte Timestamps do Firestore em milissegundos (estimando os pendentes). */
export function paraObjeto(snap) {
  const d = snap.data({ serverTimestamps: "estimate" });
  const o = { id: snap.id };
  for (const [k, v] of Object.entries(d)) o[k] = v && typeof v.toMillis === "function" ? v.toMillis() : v;
  return o;
}
