import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";
import { FONTES_PADRAO } from "../../src/domain/fontesPadrao.js";

const cbs = {};
let conectado = true;
vi.mock("../../src/firebase.js", () => ({ agoraServidor: () => Date.now() }));
vi.mock("../../src/services/sessoes.js", () => ({
  ouvirSessaoAtiva: vi.fn((cb) => ((cbs.sessao = cb), () => {})),
}));
vi.mock("../../src/services/fontes.js", () => ({
  ouvirFontes: vi.fn((cb) => ((cbs.fontes = cb), () => {})),
}));
vi.mock("../../src/services/aparelhos.js", () => ({
  ouvirAparelhos: vi.fn((cb) => ((cbs.aparelhos = cb), () => {})),
  sairDoAparelho: vi.fn(async () => {}),
}));
vi.mock("../../src/services/pedidos.js", () => ({
  ouvirMeusPedidos: vi.fn((s, u, cb) => ((cbs.pedidos = cb), () => {})),
  enviarToque: vi.fn(async () => "criado"),
}));
vi.mock("../../src/hooks/useConexao.js", () => ({ useConexao: () => conectado }));
vi.mock("../../src/hooks/useWakeLock.js", () => ({ useWakeLock: () => {} }));

import Ministrante from "../../src/pages/Ministrante.jsx";
import { enviarToque } from "../../src/services/pedidos.js";

const SESSAO = {
  id: "2026-12-13-noite",
  nomeCulto: "Domingo noite",
  status: "ativa",
  ministranteFonteId: "sf-verde",
  atribuicoes: { "sf-verde": "CRIS", "fio-verde": "ROSE", "fio-vermelho": null, "fio-amarelo": "MIRIAN", "fio-azul": null, "sf-vermelho": "Pastor" },
};
const fontes = FONTES_PADRAO.map((f) => ({ ...f }));

function montar({ operadorOnline = true } = {}) {
  render(<Ministrante uid="u1" aparelho={{ nome: "CRIS", papel: "ministrante" }} />);
  act(() => {
    cbs.sessao(SESSAO);
    cbs.fontes(fontes);
    cbs.aparelhos([{ id: "op", papel: "operador", status: "aprovado", vistoEm: operadorOnline ? Date.now() : Date.now() - 600e3 }]);
  });
  act(() => cbs.pedidos([]));
}

beforeEach(() => {
  vi.clearAllMocks();
  conectado = true;
});
afterEach(() => vi.useRealTimers());

describe("Ministrante", () => {
  it("sem sessão avisa que nenhum culto foi iniciado", () => {
    render(<Ministrante uid="u1" aparelho={{ nome: "CRIS" }} />);
    act(() => {
      cbs.sessao(null);
      cbs.fontes(fontes);
      cbs.aparelhos([]);
    });
    expect(screen.getByText("Nenhum culto iniciado pelo operador")).toBeInTheDocument();
  });

  it("toque no cartão e em RETORNO + chama enviarToque com retornoDestino pastor", async () => {
    montar();
    fireEvent.click(screen.getByRole("button", { name: /ROSE/ }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "RETORNO +" })));
    expect(enviarToque).toHaveBeenCalledWith({
      sessaoId: SESSAO.id,
      toque: { fonteId: "fio-verde", acao: "retorno", sentido: "+" },
      remetente: { uid: "u1", nome: "CRIS" },
      retornoDestino: "pastor",
    });
  });

  it("marca o microfone do próprio ministrante com ★", () => {
    montar();
    expect(screen.getByRole("button", { name: /CRIS/ })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Microfone do ministrante" })).toHaveTextContent("★");
  });

  it("offline desabilita botões e mostra aviso, sem enviar", () => {
    conectado = false;
    montar();
    expect(screen.getByText("Sem conexão. Use sinal com a mão.")).toBeInTheDocument();
    const cartao = screen.getByRole("button", { name: /ROSE/ });
    expect(cartao).toBeDisabled();
    fireEvent.click(cartao);
    expect(enviarToque).not.toHaveBeenCalled();
  });

  it("operador offline mostra aviso mas permite enviar", async () => {
    montar({ operadorOnline: false });
    expect(screen.getByText("Operador offline")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /ROSE/ }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "VOLUME +" })));
    expect(enviarToque).toHaveBeenCalled();
  });

  it("pedido feito mostra ✓ Feito e some após 3 s", () => {
    vi.useFakeTimers();
    montar();
    act(() =>
      cbs.pedidos([{ id: "p", fonteId: "fio-verde", acao: "volume", sentido: "+", intensidade: 1, status: "feito", atualizadoEm: Date.now(), feitoEm: Date.now() }])
    );
    expect(screen.getByText("✓ Feito")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(3500));
    expect(screen.queryByText("✓ Feito")).not.toBeInTheDocument();
  });

  it("pedido pendente aparece no cartão com o rótulo", () => {
    montar();
    act(() =>
      cbs.pedidos([{ id: "p", fonteId: "fio-verde", acao: "retorno", sentido: "+", intensidade: 2, retornoDestino: "pastor", status: "pendente", atualizadoEm: Date.now() }])
    );
    expect(screen.getByText("Enviado: RETORNO ++")).toBeInTheDocument();
  });

  it("MICROFONIA fica só na aba GERAL", () => {
    montar();
    expect(screen.queryByRole("button", { name: "MICROFONIA" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "GERAL" }));
    expect(screen.getByRole("button", { name: "MICROFONIA" })).toBeInTheDocument();
  });

  it("MICROFONIA envia com um toque", async () => {
    montar();
    fireEvent.click(screen.getByRole("tab", { name: "GERAL" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "MICROFONIA" })));
    expect(enviarToque).toHaveBeenCalledWith(
      expect.objectContaining({ toque: { fonteId: "geral", acao: "microfonia", sentido: null } })
    );
  });

  it("instrumentos ficam na aba INSTRUMENTOS", () => {
    montar();
    expect(screen.queryByRole("button", { name: /TECLADO/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "INSTRUMENTOS" }));
    expect(screen.getByRole("button", { name: /TECLADO/ })).toBeInTheDocument();
  });

  it("painel fecha no envio e mostra 'Comando enviado' que some sozinho", async () => {
    vi.useFakeTimers();
    montar();
    fireEvent.click(screen.getByRole("button", { name: /ROSE/ }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "VOLUME +" })));
    expect(screen.queryByRole("button", { name: "VOLUME +" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Comando enviado");
    act(() => vi.advanceTimersByTime(2600));
    expect(screen.queryByText("Comando enviado")).not.toBeInTheDocument();
  });
});
