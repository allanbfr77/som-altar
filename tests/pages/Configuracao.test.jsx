import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act, fireEvent, within } from "@testing-library/react";
import { FONTES_PADRAO } from "../../src/domain/fontesPadrao.js";

vi.mock("../../src/firebase.js", () => ({ agoraServidor: () => Date.now() }));
vi.mock("../../src/services/aparelhos.js", () => ({
  aprovarAparelho: vi.fn(async () => {}),
  removerAparelho: vi.fn(async () => {}),
  sairDoAparelho: vi.fn(async () => {}),
}));
vi.mock("../../src/services/fontes.js", () => ({
  salvarFonte: vi.fn(async () => {}),
  removerFonte: vi.fn(async () => {}),
}));
vi.mock("../../src/services/sessoes.js", () => ({
  ultimaSessao: vi.fn(async () => ({ id: "s0", nomeCulto: "Domingo manhã" })),
  encerrarSessao: vi.fn(async () => {}),
  limparHistorico: vi.fn(async () => {}),
}));
vi.mock("../../src/services/pedidos.js", () => ({
  historico: vi.fn(async () => [
    { id: "h1", fonteId: "fio-verde", acao: "volume", sentido: "+", intensidade: 2, status: "feito", criadoEm: new Date("2026-12-13T19:05:00").getTime(), remetenteNome: "CRIS" },
  ]),
}));

import Configuracao from "../../src/pages/Configuracao.jsx";
import { aprovarAparelho, removerAparelho } from "../../src/services/aparelhos.js";
import { salvarFonte } from "../../src/services/fontes.js";
import { encerrarSessao, limparHistorico } from "../../src/services/sessoes.js";

const APARELHOS = [
  { id: "op", papel: "operador", nome: "ALAN", status: "aprovado" },
  { id: "m1", papel: "ministrante", nome: "CRIS", status: "aprovado" },
  { id: "p1", papel: "ministrante", nome: "DANY", status: "pendente" },
];

async function montar(props = {}) {
  render(
    <Configuracao uid="op" sessao={{ id: "s1", nomeCulto: "Domingo noite" }} fontes={FONTES_PADRAO} aparelhos={APARELHOS} onVoltar={() => {}} {...props} />
  );
  await act(async () => {});
}

beforeEach(() => vi.clearAllMocks());

describe("Configuracao", () => {
  it("aparelho pendente aparece primeiro e Aprovar usa o nome editado", async () => {
    await montar();
    const linhas = screen.getAllByTestId("aparelho");
    expect(within(linhas[0]).getByDisplayValue("DANY")).toBeInTheDocument();
    fireEvent.change(within(linhas[0]).getByDisplayValue("DANY"), { target: { value: "DANIELA" } });
    await act(async () => fireEvent.click(within(linhas[0]).getByRole("button", { name: "Aprovar" })));
    expect(aprovarAparelho).toHaveBeenCalledWith("p1", "DANIELA");
  });

  it("Remover pede confirmação antes de remover", async () => {
    await montar();
    const linha = screen.getAllByTestId("aparelho").find((l) => within(l).queryByText("CRIS"));
    fireEvent.click(within(linha).getByRole("button", { name: "Remover" }));
    expect(removerAparelho).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Confirmar remoção" })));
    expect(removerAparelho).toHaveBeenCalledWith("m1");
  });

  it("não oferece Remover para o próprio aparelho", async () => {
    await montar();
    const linha = screen.getAllByTestId("aparelho").find((l) => within(l).queryByText("ALAN"));
    expect(within(linha).queryByRole("button", { name: "Remover" })).not.toBeInTheDocument();
  });

  it("mover ↑ troca a ordem de duas fontes", async () => {
    await montar();
    fireEvent.click(screen.getByRole("tab", { name: "Ordem" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Subir Com fio verde" })));
    expect(salvarFonte).toHaveBeenCalledWith({ id: "fio-verde", ordem: 0 });
    expect(salvarFonte).toHaveBeenCalledWith({ id: "sf-verde", ordem: 1 });
  });

  it("edita o retorno de um microfone", async () => {
    await montar();
    fireEvent.click(screen.getByRole("tab", { name: "Microfones" }));
    await act(async () =>
      fireEvent.change(screen.getByLabelText("Retorno de Com fio azul"), { target: { value: "musicos" } })
    );
    expect(salvarFonte).toHaveBeenCalledWith({ id: "fio-azul", retorno: "musicos" });
  });

  it("adiciona instrumento", async () => {
    await montar();
    fireEvent.click(screen.getByRole("tab", { name: "Instrumentos" }));
    fireEvent.change(screen.getByLabelText("Novo instrumento"), { target: { value: "guitarra" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Adicionar" })));
    expect(salvarFonte).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: "instrumento", nome: "GUITARRA", ativa: true, ordem: 9 })
    );
  });

  it("histórico lista pedidos do culto", async () => {
    await montar();
    fireEvent.click(screen.getByRole("tab", { name: "Histórico" }));
    await act(async () => {});
    expect(screen.getByText(/VOLUME \+\+/)).toBeInTheDocument();
    expect(screen.getByText(/19:05/)).toBeInTheDocument();
  });

  it("limpar histórico pede confirmação e esvazia a lista", async () => {
    await montar();
    fireEvent.click(screen.getByRole("tab", { name: "Histórico" }));
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: "Limpar histórico" }));
    expect(limparHistorico).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Confirmar limpeza" })));
    expect(limparHistorico).toHaveBeenCalledWith("s1");
    expect(screen.queryByText(/VOLUME \+\+/)).not.toBeInTheDocument();
    expect(screen.getByText("Nenhum pedido no histórico.")).toBeInTheDocument();
  });

  it("encerrar culto pede confirmação", async () => {
    await montar();
    fireEvent.click(screen.getByRole("button", { name: "Encerrar culto" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Confirmar encerramento" })));
    expect(encerrarSessao).toHaveBeenCalledWith("s1");
  });
});
