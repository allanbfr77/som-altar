/** Fontes iniciais (spec §2). A ordem define o mapa do operador e é editável. */
export const FONTES_PADRAO = [
  { id: "sf-verde", tipo: "voz", nome: "Sem fio verde", cor: "#2ecc71", retorno: "pastor", vagaEscala: "MINISTRANTE" },
  { id: "fio-verde", tipo: "voz", nome: "Com fio verde", cor: "#2ecc71", retorno: "pastor", vagaEscala: "BVOCAL 1" },
  { id: "fio-vermelho", tipo: "voz", nome: "Com fio vermelho", cor: "#e74c3c", retorno: "pastor", vagaEscala: "BVOCAL 2" },
  { id: "fio-amarelo", tipo: "voz", nome: "Com fio amarelo", cor: "#f1c40f", retorno: "pastor", vagaEscala: "BVOCAL 3" },
  { id: "fio-azul", tipo: "voz", nome: "Com fio azul", cor: "#3498db", retorno: "pastor", vagaEscala: "BVOCAL 4" },
  { id: "sf-vermelho", tipo: "voz", nome: "Sem fio vermelho", cor: "#e74c3c", retorno: "pastor", vagaEscala: null, padrao: "Pastor" },
  { id: "teclado", tipo: "instrumento", nome: "TECLADO", cor: "#bdc3c7" },
  { id: "baixo-violao", tipo: "instrumento", nome: "BAIXO/VIOLÃO", cor: "#bdc3c7" },
  { id: "geral", tipo: "geral", nome: "GERAL", cor: "#9b59b6" },
].map((f, i) => ({ retorno: null, vagaEscala: null, padrao: null, ...f, ordem: i, ativa: true }));
