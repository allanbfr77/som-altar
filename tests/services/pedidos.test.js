import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { doc, setDoc, getDoc, Timestamp } from "firebase/firestore";
import { garantirLogin } from "../../src/firebase.js";
import { enviarToque, marcarFeito, historico } from "../../src/services/pedidos.js";

const SESSAO = "2026-12-13-noite";
let env, uid;

async function semear(fn) {
  await env.withSecurityRulesDisabled((ctx) => fn(ctx.firestore()));
}
async function ler(path) {
  let r;
  await env.withSecurityRulesDisabled(async (ctx) => {
    r = (await getDoc(doc(ctx.firestore(), path))).data();
  });
  return r;
}
async function pedidos() {
  return historico(SESSAO);
}
const toque = (acao, sentido, fonteId = "fio-verde") => ({
  sessaoId: SESSAO,
  toque: { fonteId, acao, sentido },
  remetente: { uid, nome: "CRIS" },
  retornoDestino: acao === "retorno" ? "pastor" : null,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-som-palco",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
  });
  uid = await garantirLogin();
});
afterAll(() => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await semear(async (db) => {
    await setDoc(doc(db, `aparelhos/${uid}`), { papel: "ministrante", nome: "CRIS", status: "aprovado" });
    await setDoc(doc(db, `sessoes/${SESSAO}`), {
      status: "ativa",
      encerraEm: Timestamp.fromMillis(Date.now() + 3600e3),
    });
  });
});

describe("enviarToque", () => {
  it("primeiro toque cria pedido pendente intensidade 1", async () => {
    expect(await enviarToque(toque("volume", "+"))).toBe("criado");
    const lista = await pedidos();
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ fonteId: "fio-verde", acao: "volume", sentido: "+", intensidade: 1, status: "pendente", remetenteNome: "CRIS" });
  });

  it("tocar duas vezes rápido acumula", async () => {
    await Promise.all([enviarToque(toque("volume", "+")), enviarToque(toque("volume", "+"))]);
    const lista = await pedidos();
    expect(lista).toHaveLength(1);
    expect(lista[0].intensidade).toBe(2);
  });

  it("oposto em intensidade 1 anula", async () => {
    await enviarToque(toque("retorno", "+"));
    expect(await enviarToque(toque("retorno", "-"))).toBe("anulado");
    const lista = await pedidos();
    expect(lista[0].status).toBe("anulado");
  });

  it("pedido expirado não acumula", async () => {
    await semear((db) =>
      setDoc(doc(db, `sessoes/${SESSAO}/pedidos/velho`), {
        fonteId: "fio-verde", acao: "volume", sentido: "+", intensidade: 1, retornoDestino: null,
        remetenteUid: uid, remetenteNome: "CRIS", status: "pendente",
        criadoEm: Timestamp.fromMillis(Date.now() - 180e3),
        atualizadoEm: Timestamp.fromMillis(Date.now() - 180e3),
      })
    );
    expect(await enviarToque(toque("volume", "+"))).toBe("criado");
    expect(await pedidos()).toHaveLength(2);
  });

  it("volume e retorno da mesma fonte são independentes", async () => {
    await enviarToque(toque("volume", "+"));
    await enviarToque(toque("retorno", "+"));
    const lista = await pedidos();
    expect(lista).toHaveLength(2);
    expect(lista.every((p) => p.intensidade === 1)).toBe(true);
    expect(lista.find((p) => p.acao === "retorno").retornoDestino).toBe("pastor");
  });
});

describe("marcarFeito", () => {
  beforeEach(async () => {
    await semear((db) => setDoc(doc(db, `aparelhos/${uid}`), { papel: "operador", nome: "ALAN", status: "aprovado" }));
    await semear((db) =>
      setDoc(doc(db, `sessoes/${SESSAO}/pedidos/p1`), {
        fonteId: "fio-verde", acao: "volume", sentido: "+", intensidade: 2, retornoDestino: null,
        remetenteUid: "outro", remetenteNome: "CRIS", status: "pendente",
        criadoEm: Timestamp.fromMillis(1_000_000), atualizadoEm: Timestamp.fromMillis(2_000_000),
      })
    );
  });

  it("marca feito quando o pedido é o mesmo que estava na tela", async () => {
    expect(await marcarFeito(SESSAO, "p1", 2_000_000)).toBe(true);
    const snap = await ler(`sessoes/${SESSAO}/pedidos/p1`);
    expect(snap.status).toBe("feito");
  });

  it("marcarFeito ignora pedido já substituído", async () => {
    expect(await marcarFeito(SESSAO, "p1", 1_500_000)).toBe(false);
    const st = (await ler(`sessoes/${SESSAO}/pedidos/p1`)).status;
    expect(st).toBe("pendente");
  });
});
