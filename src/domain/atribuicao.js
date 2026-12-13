export const FUNCAO_MESA_SOM = "MESA DE SOM";

/** Sugere quem fica com cada microfone a partir da escala do Louvor (spec §4.4). */
export function sugerirAtribuicoes(fontes, escala) {
  const porFuncao = new Map(
    escala.filter((e) => e.funcao !== FUNCAO_MESA_SOM).map((e) => [e.funcao, e.pessoaNome])
  );
  const atribuicoes = {};
  let ministranteFonteId = null;
  for (const f of fontes) {
    if (f.tipo !== "voz") continue;
    const pessoa = f.vagaEscala ? porFuncao.get(f.vagaEscala) : undefined;
    atribuicoes[f.id] = pessoa || f.padrao || null;
    if (f.vagaEscala === "MINISTRANTE") ministranteFonteId = f.id;
  }
  return { atribuicoes, ministranteFonteId };
}

export function operadorDaEscala(escala) {
  return escala.find((e) => e.funcao === FUNCAO_MESA_SOM)?.pessoaNome || null;
}
