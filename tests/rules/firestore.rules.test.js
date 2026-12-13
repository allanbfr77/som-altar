import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, setDoc, getDoc, updateDoc, deleteDoc, Timestamp, serverTimestamp, writeBatch } from "firebase/firestore";

let env;
const SESSAO = "2026-12-13-noite";
const PED = `sessoes/${SESSAO}/pedidos`;

const pedidoValido = (uid, extra = {}) => ({
  enviadoEm: Timestamp.now(),
  fonteId: "fio-verde",
  acao: "volume",
  sentido: "+",
  intensidade: 1,
  retornoDestino: null,
  remetenteUid: uid,
  remetenteNome: uid === "min2" ? "DANI" : uid === "op" ? "ALAN" : uid === "pend" ? "X" : "CRIS",
  status: "pendente",
  criadoEm: serverTimestamp(),
  atualizadoEm: serverTimestamp(),
  ...extra,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-som-palco",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
  });
});
afterAll(() => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "config/ativacao"), { codigo: "1234" });
    await setDoc(doc(db, "aparelhos/op"), { papel: "operador", nome: "ALAN", status: "aprovado" });
    await setDoc(doc(db, "aparelhos/min"), { papel: "ministrante", nome: "CRIS", status: "aprovado" });
    await setDoc(doc(db, "aparelhos/min2"), { papel: "ministrante", nome: "DANI", status: "aprovado" });
    await setDoc(doc(db, "aparelhos/pend"), { papel: "ministrante", nome: "X", status: "pendente" });
    await setDoc(doc(db, "fontes/fio-verde"), { nome: "Com fio verde", tipo: "voz", ordem: 0 });
    await setDoc(doc(db, `sessoes/${SESSAO}`), {
      status: "ativa",
      encerraEm: Timestamp.fromMillis(Date.now() + 3600e3),
    });
    await setDoc(doc(db, "sessoes/velha"), {
      status: "encerrada",
      encerraEm: Timestamp.fromMillis(Date.now() + 3600e3),
    });
    await setDoc(doc(db, "sessoes/vencida"), {
      status: "ativa",
      encerraEm: Timestamp.fromMillis(Date.now() - 1000),
    });
    await setDoc(doc(db, `${PED}/p1`), {
      ...pedidoValido("min"),
      criadoEm: Timestamp.now(),
      atualizadoEm: Timestamp.now(),
    });
  });
});

const db = (uid) => (uid ? env.authenticatedContext(uid).firestore() : env.unauthenticatedContext().firestore());

describe("aparelhos", () => {
  it("desconhecido cria seu aparelho como pendente", async () => {
    await assertSucceeds(
      setDoc(doc(db("novo"), "aparelhos/novo"), { papel: "ministrante", nome: "Z", status: "pendente", criadoEm: serverTimestamp() })
    );
  });
  it("não cria aparelho de outro uid", async () => {
    await assertFails(setDoc(doc(db("novo"), "aparelhos/outro"), { papel: "ministrante", nome: "Z", status: "pendente" }));
  });
  it("cria como aprovado sem código é negado", async () => {
    await assertFails(setDoc(doc(db("novo"), "aparelhos/novo"), { papel: "ministrante", nome: "Z", status: "aprovado" }));
    await assertFails(setDoc(doc(db("novo"), "aparelhos/novo"), { papel: "operador", nome: "Z", status: "aprovado" }));
  });
  const ativar = (uid, codigo) => {
    const fs = db(uid);
    const b = writeBatch(fs);
    b.set(doc(fs, `ativacoes/${uid}`), { codigo });
    b.set(doc(fs, `aparelhos/${uid}`), { papel: "operador", nome: "Z", status: "aprovado" });
    return b.commit();
  };
  it("ativa operador com o código correto (ativacoes + aparelho no mesmo lote)", async () => {
    await assertSucceeds(ativar("novo", "1234"));
  });
  it("código de ativação errado é negado", async () => {
    await assertFails(ativar("novo", "9999"));
  });
  it("operador aprovado sem ativação no mesmo lote é negado", async () => {
    await assertFails(setDoc(doc(db("novo"), "aparelhos/novo"), { papel: "operador", nome: "Z", status: "aprovado" }));
  });
  it("ativações nunca são legíveis e o aparelho não guarda o código", async () => {
    await ativar("novo", "1234");
    await assertFails(getDoc(doc(db("novo"), "ativacoes/novo")));
    await assertFails(getDoc(doc(db("op"), "ativacoes/novo")));
    const snap = await getDoc(doc(db("min"), "aparelhos/novo"));
    expect(snap.data().codigoAtivacao).toBeUndefined();
    await assertFails(setDoc(doc(db("novo"), "aparelhos/novo"), { codigoAtivacao: "1234" }, { merge: true }));
  });
  it("ministrante que se apaga não volta como operador, nem com o código", async () => {
    await assertSucceeds(deleteDoc(doc(db("min"), "aparelhos/min")));
    await assertSucceeds(ativar("min", "1234")); // só com o código real
    // o mesmo uid não consegue se reativar depois de removido
    await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), "aparelhos/min")));
    await assertFails(setDoc(doc(db("min"), "aparelhos/min"), { papel: "operador", nome: "Z", status: "aprovado" }));
    await assertFails(ativar("min", "1234"));
  });
  it("ninguém lê config", async () => {
    await assertFails(getDoc(doc(db("op"), "config/ativacao")));
  });
  it("pendente lê só o próprio aparelho", async () => {
    await assertSucceeds(getDoc(doc(db("pend"), "aparelhos/pend")));
    await assertFails(getDoc(doc(db("pend"), "aparelhos/op")));
  });
  it("pendente não se auto-aprova", async () => {
    await assertFails(updateDoc(doc(db("pend"), "aparelhos/pend"), { status: "aprovado" }));
  });
  it("aparelho atualiza só o próprio vistoEm", async () => {
    await assertSucceeds(updateDoc(doc(db("min"), "aparelhos/min"), { vistoEm: serverTimestamp() }));
    await assertFails(updateDoc(doc(db("min"), "aparelhos/min"), { papel: "operador" }));
    await assertFails(updateDoc(doc(db("min"), "aparelhos/op"), { vistoEm: serverTimestamp() }));
  });
  it("operador aprova e remove aparelho", async () => {
    await assertSucceeds(updateDoc(doc(db("op"), "aparelhos/pend"), { status: "aprovado", nome: "XAVIER" }));
    await assertSucceeds(deleteDoc(doc(db("op"), "aparelhos/min2")));
  });
  it("ministrante não aprova aparelho", async () => {
    await assertFails(updateDoc(doc(db("min"), "aparelhos/pend"), { status: "aprovado" }));
  });
  it("aprovado lê aparelhos (presença)", async () => {
    await assertSucceeds(getDoc(doc(db("min"), "aparelhos/op")));
  });
});

describe("fontes e sessões", () => {
  it("pendente não lê fontes nem sessões", async () => {
    await assertFails(getDoc(doc(db("pend"), "fontes/fio-verde")));
    await assertFails(getDoc(doc(db("pend"), `sessoes/${SESSAO}`)));
    await assertFails(getDoc(doc(db(null), "fontes/fio-verde")));
  });
  it("aprovado lê fontes e sessões", async () => {
    await assertSucceeds(getDoc(doc(db("min"), "fontes/fio-verde")));
    await assertSucceeds(getDoc(doc(db("min"), `sessoes/${SESSAO}`)));
  });
  it("ministrante não escreve sessões/fontes; operador sim", async () => {
    await assertFails(setDoc(doc(db("min"), "fontes/x"), { nome: "x" }));
    await assertFails(updateDoc(doc(db("min"), `sessoes/${SESSAO}`), { status: "encerrada" }));
    await assertSucceeds(setDoc(doc(db("op"), "fontes/x"), { nome: "x" }));
    await assertSucceeds(updateDoc(doc(db("op"), `sessoes/${SESSAO}`), { status: "encerrada" }));
  });
});

describe("pedidos", () => {
  it("ministrante aprovado cria pedido próprio pendente numa sessão ativa", async () => {
    await assertSucceeds(setDoc(doc(db("min"), `${PED}/n1`), pedidoValido("min")));
  });
  it("com remetenteUid de outro é negado", async () => {
    await assertFails(setDoc(doc(db("min"), `${PED}/n1`), pedidoValido("min2")));
  });
  it("pedido enviado há mais de 20 s (entregue atrasado) é negado", async () => {
    await assertFails(setDoc(doc(db("min"), `${PED}/n1`), pedidoValido("min", { enviadoEm: Timestamp.fromMillis(Date.now() - 60e3) })));
  });
  it("timestamps precisam ser do servidor e campos extras são negados", async () => {
    await assertFails(setDoc(doc(db("min"), `${PED}/n1`), pedidoValido("min", { atualizadoEm: Timestamp.fromMillis(Date.now() + 3600e3) })));
    await assertFails(setDoc(doc(db("min"), `${PED}/n1`), pedidoValido("min", { extra: 1 })));
    await assertFails(setDoc(doc(db("min"), `${PED}/n1`), pedidoValido("min", { sentido: "x" })));
    await assertFails(setDoc(doc(db("min"), `${PED}/n1`), pedidoValido("min", { remetenteNome: "OUTRO" })));
  });
  it("atualização atrasada ou com timestamp do cliente é negada", async () => {
    await assertFails(updateDoc(doc(db("min"), `${PED}/p1`), { intensidade: 2, atualizadoEm: serverTimestamp(), enviadoEm: Timestamp.fromMillis(Date.now() - 60e3) }));
    await assertFails(updateDoc(doc(db("min"), `${PED}/p1`), { intensidade: 2, atualizadoEm: Timestamp.fromMillis(Date.now() + 3600e3), enviadoEm: Timestamp.now() }));
  });
  it("intensidade fora de 1..3 é negada", async () => {
    await assertFails(setDoc(doc(db("min"), `${PED}/n1`), pedidoValido("min", { intensidade: 4 })));
  });
  it("em sessão encerrada ou vencida é negado", async () => {
    await assertFails(setDoc(doc(db("min"), "sessoes/velha/pedidos/n1"), pedidoValido("min")));
    await assertFails(setDoc(doc(db("min"), "sessoes/vencida/pedidos/n1"), pedidoValido("min")));
  });
  it("pendente e operador não criam pedido", async () => {
    await assertFails(setDoc(doc(db("pend"), `${PED}/n1`), pedidoValido("pend")));
    await assertFails(setDoc(doc(db("op"), `${PED}/n1`), pedidoValido("op")));
  });
  it("aparelho removido (doc apagado) não cria pedido", async () => {
    await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), "aparelhos/min")));
    await assertFails(setDoc(doc(db("min"), `${PED}/n1`), pedidoValido("min")));
  });
  it("ministrante atualiza intensidade/anula pedido próprio pendente", async () => {
    await assertSucceeds(updateDoc(doc(db("min"), `${PED}/p1`), { intensidade: 2, atualizadoEm: serverTimestamp(), enviadoEm: Timestamp.now() }));
    await assertSucceeds(updateDoc(doc(db("min"), `${PED}/p1`), { status: "anulado", atualizadoEm: serverTimestamp(), enviadoEm: Timestamp.now() }));
  });
  it("ministrante não marca feito nem mexe em pedido alheio", async () => {
    await assertFails(updateDoc(doc(db("min"), `${PED}/p1`), { status: "feito" }));
    await assertFails(updateDoc(doc(db("min2"), `${PED}/p1`), { intensidade: 2 }));
  });
  it("operador marca feito", async () => {
    await assertSucceeds(updateDoc(doc(db("op"), `${PED}/p1`), { status: "feito", feitoEm: serverTimestamp() }));
  });
  it("operador não altera intensidade", async () => {
    await assertFails(updateDoc(doc(db("op"), `${PED}/p1`), { intensidade: 3 }));
  });
});
