import { describe, it, expect } from "vitest";
import {
  aplicarToque,
  chaveAcao,
  estaExpirado,
  deveSumir,
  rotuloPedido,
} from "../../src/domain/pedidos.js";
import { FONTES_PADRAO } from "../../src/domain/fontesPadrao.js";

const ativo = (acao, sentido, intensidade) => ({
  fonteId: "fio-verde",
  acao,
  sentido,
  intensidade,
  status: "pendente",
});

describe("aplicarToque", () => {
  it("sem ativo cria com intensidade 1", () => {
    expect(aplicarToque(null, { fonteId: "fio-verde", acao: "volume", sentido: "+" })).toEqual({
      op: "criar",
      intensidade: 1,
    });
  });

  it("mesmo sentido sobe até 3", () => {
    expect(aplicarToque(ativo("volume", "+", 1), { acao: "volume", sentido: "+" })).toEqual({
      op: "atualizar",
      intensidade: 2,
    });
    expect(aplicarToque(ativo("volume", "+", 3), { acao: "volume", sentido: "+" })).toEqual({
      op: "atualizar",
      intensidade: 3,
    });
  });

  it("sentido oposto reduz 1", () => {
    expect(aplicarToque(ativo("retorno", "+", 2), { acao: "retorno", sentido: "-" })).toEqual({
      op: "atualizar",
      intensidade: 1,
    });
  });

  it("sentido oposto em intensidade 1 anula", () => {
    expect(aplicarToque(ativo("retorno", "+", 1), { acao: "retorno", sentido: "-" })).toEqual({
      op: "anular",
    });
  });

  it("microfonia ativa re-alerta", () => {
    expect(
      aplicarToque(ativo("microfonia", null, 1), { acao: "microfonia", sentido: null })
    ).toEqual({ op: "atualizar", intensidade: 1 });
  });
});

describe("chaveAcao", () => {
  it("agrupa por tipo de ação", () => {
    expect(chaveAcao("volume")).toBe("volume");
    expect(chaveAcao("retorno")).toBe("retorno");
    expect(chaveAcao("pa")).toBe("pa");
    expect(chaveAcao("microfonia")).toBe("microfonia");
  });
});

describe("expiração", () => {
  const agora = 1_000_000_000;
  it("estaExpirado após 120 s", () => {
    expect(estaExpirado({ atualizadoEm: agora - 119_000 }, agora)).toBe(false);
    expect(estaExpirado({ atualizadoEm: agora - 121_000 }, agora)).toBe(true);
  });
  it("deveSumir 60 s após expirar", () => {
    expect(deveSumir({ atualizadoEm: agora - 179_000 }, agora)).toBe(false);
    expect(deveSumir({ atualizadoEm: agora - 181_000 }, agora)).toBe(true);
  });
});

describe("rotuloPedido", () => {
  it("formata ação, intensidade e destino", () => {
    expect(
      rotuloPedido({ acao: "retorno", sentido: "+", intensidade: 3, retornoDestino: "pastor" })
    ).toBe("RETORNO +++");
    expect(rotuloPedido({ acao: "volume", sentido: "-", intensidade: 1 })).toBe("VOLUME −");
    expect(rotuloPedido({ acao: "pa", sentido: "+", intensidade: 2 })).toBe("PA ++");
    expect(rotuloPedido({ acao: "microfonia", sentido: null, intensidade: 1 })).toBe("MICROFONIA");
    expect(
      rotuloPedido({ acao: "retorno", sentido: "-", intensidade: 2, retornoDestino: "musicos" })
    ).toBe("RETORNO −−");
  });
});

describe("FONTES_PADRAO", () => {
  it("tem as 9 fontes da spec", () => {
    expect(FONTES_PADRAO.map((f) => f.id)).toEqual([
      "sf-verde",
      "fio-verde",
      "fio-vermelho",
      "fio-amarelo",
      "fio-azul",
      "sf-vermelho",
      "teclado",
      "baixo-violao",
      "geral",
    ]);
    const sfVerde = FONTES_PADRAO.find((f) => f.id === "sf-verde");
    expect(sfVerde).toMatchObject({ tipo: "voz", cor: "#2ecc71", retorno: "pastor", vagaEscala: "MINISTRANTE" });
    expect(FONTES_PADRAO.find((f) => f.id === "fio-azul").vagaEscala).toBe("BVOCAL 4");
    expect(FONTES_PADRAO.find((f) => f.id === "geral").tipo).toBe("geral");
  });
});
