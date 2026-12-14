import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { doc, setDoc, getDoc } from "firebase/firestore";
import { auth, garantirLogin } from "../../src/firebase.js";
import { registrarAparelho, ativarOperador, sairDoAparelho } from "../../src/services/aparelhos.js";
import { semearFontesSeVazio } from "../../src/services/fontes.js";
import { iniciarSessao, ultimaSessao, limparHistorico } from "../../src/services/sessoes.js";

let env, uid;
async function ler(path) {
  let r;
  await env.withSecurityRulesDisabled(async (ctx) => {
    r = (await getDoc(doc(ctx.firestore(), path))).data();
  });
  return r;
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-som-altar",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
  });
  uid = await garantirLogin();
});
afterAll(() => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "config/ativacao"), { codigo: "4321" }));
});

describe("aparelhos", () => {
  it("registrar cria pendente", async () => {
    await registrarAparelho({ papel: "ministrante", nome: "CRIS" });
    expect(await ler(`aparelhos/${uid}`)).toMatchObject({ papel: "ministrante", nome: "CRIS", status: "pendente" });
  });

  it("ativarOperador com código certo fica aprovado", async () => {
    await ativarOperador({ nome: "ALAN", codigo: "4321" });
    expect(await ler(`aparelhos/${uid}`)).toMatchObject({ papel: "operador", status: "aprovado" });
  });

  it("ativarOperador com código errado falha", async () => {
    await expect(ativarOperador({ nome: "ALAN", codigo: "0000" })).rejects.toThrow();
  });
});

describe("fontes e sessões (operador)", () => {
  beforeEach(() => ativarOperador({ nome: "ALAN", codigo: "4321" }));

  it("semeia as fontes padrão só uma vez", async () => {
    expect(await semearFontesSeVazio()).toBe(true);
    expect(await semearFontesSeVazio()).toBe(false);
    expect(await ler("fontes/sf-verde")).toMatchObject({ nome: "Sem fio verde", ordem: 0 });
  });

  it("iniciarSessao encerra a anterior e ultimaSessao devolve a nova", async () => {
    const culto = (id) => ({ id, data: id.slice(0, 10), turno: "noite", nome: "Domingo noite", fim: new Date(Date.now() + 3600e3) });
    await iniciarSessao({ culto: culto("2026-12-06-noite"), atribuicoes: { "sf-verde": "X" }, ministranteFonteId: "sf-verde" });
    await iniciarSessao({ culto: culto("2026-12-13-noite"), atribuicoes: { "sf-verde": "CRIS" }, ministranteFonteId: "sf-verde" });
    expect((await ler("sessoes/2026-12-06-noite")).status).toBe("encerrada");
    const s = await ler("sessoes/2026-12-13-noite");
    expect(s).toMatchObject({ status: "ativa", atribuicoes: { "sf-verde": "CRIS" } });
    expect(s.encerraEm.toMillis()).toBeGreaterThan(Date.now() + 2 * 3600e3 - 5000);
    expect((await ultimaSessao()).id).toBe("2026-12-13-noite");
  });

  it("limparHistorico marca a sessão com historicoLimpoEm (operador)", async () => {
    const culto = { id: "2026-12-13-noite", data: "2026-12-13", turno: "noite", nome: "Domingo noite", fim: new Date(Date.now() + 3600e3) };
    await iniciarSessao({ culto, atribuicoes: {}, ministranteFonteId: "sf-verde" });
    await limparHistorico(culto.id);
    expect((await ler(`sessoes/${culto.id}`)).historicoLimpoEm).toBeDefined();
  });
});

describe("sair", () => {
  it("apaga o aparelho e encerra a sessão anônima", async () => {
    await registrarAparelho({ papel: "ministrante", nome: "CRIS" });
    const antigo = uid;
    await sairDoAparelho(antigo);
    expect(await ler(`aparelhos/${antigo}`)).toBeUndefined();
    expect(auth.currentUser).toBeNull();
    uid = await garantirLogin(); // novo uid anônimo, como no reload do app
    expect(uid).not.toBe(antigo);
  });
});
