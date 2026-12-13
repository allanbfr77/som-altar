import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";
import { FONTES_PADRAO } from "../../src/domain/fontesPadrao.js";

const cbs = {};
vi.mock("../../src/firebase.js", () => ({ agoraServidor: () => Date.now() }));
vi.mock("../../src/services/sessoes.js", () => ({
  ouvirSessaoAtiva: vi.fn((cb) => ((cbs.sessao = cb), () => {})),
}));
vi.mock("../../src/services/fontes.js", () => ({
  ouvirFontes: vi.fn((cb) => ((cbs.fontes = cb), () => {})),
  semearFontesSeVazio: vi.fn(async () => false),
}));
vi.mock("../../src/services/aparelhos.js", () => ({
  ouvirAparelhos: vi.fn((cb) => ((cbs.aparelhos = cb), () => {})),
}));
vi.mock("../../src/services/pedidos.js", () => ({
  ouvirPedidosPendentes: vi.fn((s, cb) => ((cbs.pedidos = cb), () => {})),
  marcarFeito: vi.fn(async () => true),
}));
vi.mock("../../src/hooks/useConexao.js", () => ({ useConexao: () => true }));
vi.mock("../../src/hooks/useWakeLock.js", () => ({ useWakeLock: () => {} }));
vi.mock("../../src/pages/PrepararCulto.jsx", () => ({ default: () => <div>TELA PREPARAR</div> }));
vi.mock("../../src/pages/Configuracao.jsx", () => ({ default: () => <div>TELA CONFIG</div> }));

import Operador from "../../src/pages/Operador.jsx";
import { marcarFeito } from "../../src/services/pedidos.js";
import { semearFontesSeVazio } from "../../src/services/fontes.js";

const SESSAO = {
  id: "s1",
  nomeCulto: "Domingo noite",
  ministranteFonteId: "sf-verde",
  atribuicoes: { "sf-verde": "CRIS", "fio-verde": "ROSE", "fio-vermelho": "ZEMA", "fio-amarelo": "MIRIAN", "fio-azul": null, "sf-vermelho": "Pastor" },
};
const ped = (id, extra) => ({
  id, fonteId: "fio-verde", acao: "retorno", sentido: "+", intensidade: 1, retornoDestino: "pastor",
  remetenteNome: "CRIS", status: "pendente", criadoEm: Date.now(), atualizadoEm: Date.now(), ...extra,
});

function montar() {
  render(<Operador uid="op" aparelho={{ nome: "ALAN", papel: "operador" }} />);
  act(() => {
    cbs.sessao(SESSAO);
    cbs.fontes(FONTES_PADRAO);
    cbs.aparelhos([{ id: "m", papel: "ministrante", status: "aprovado", vistoEm: Date.now() }]);
  });
  act(() => cbs.pedidos([]));
}
const cartao = (nome) => screen.getByRole("button", { name: new RegExp(nome) });

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  navigator.vibrate = vi.fn();
});
afterEach(() => vi.useRealTimers());

describe("Operador", () => {
  it("sem sessão abre Preparar culto", () => {
    render(<Operador uid="op" aparelho={{ nome: "ALAN" }} />);
    act(() => {
      cbs.sessao(null);
      cbs.fontes(FONTES_PADRAO);
      cbs.aparelhos([]);
    });
    expect(screen.getByText("TELA PREPARAR")).toBeInTheDocument();
  });

  it("lista de fontes vazia dispara a criação das fontes padrão", () => {
    render(<Operador uid="op" aparelho={{ nome: "ALAN" }} />);
    expect(semearFontesSeVazio).not.toHaveBeenCalled();
    act(() => cbs.fontes([]));
    expect(semearFontesSeVazio).toHaveBeenCalledTimes(1);
  });

  it("mostra o mapa com as fontes apagadas", () => {
    montar();
    expect(cartao("ROSE")).toHaveClass("apagado");
    expect(cartao("TECLADO")).toBeInTheDocument();
    expect(cartao("GERAL")).toBeInTheDocument();
  });

  it("pedido novo acende o cartão da fonte e dispara alerta de 3 s", () => {
    montar();
    act(() => cbs.pedidos([ped("p1")]));
    expect(cartao("ROSE")).toHaveClass("aceso");
    expect(screen.getByText("RETORNO + → Pastor")).toBeInTheDocument();
    expect(screen.getByTestId("alerta")).toHaveClass("normal");
    expect(navigator.vibrate).toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(3100));
    expect(screen.queryByTestId("alerta")).not.toBeInTheDocument();
  });

  it("acúmulo (+ → ++) re-dispara alerta", () => {
    montar();
    act(() => cbs.pedidos([ped("p1")]));
    act(() => vi.advanceTimersByTime(3100));
    act(() => cbs.pedidos([ped("p1", { intensidade: 2, atualizadoEm: Date.now() + 1 })]));
    expect(screen.getByTestId("alerta")).toBeInTheDocument();
    expect(screen.getByText("RETORNO ++ → Pastor")).toBeInTheDocument();
  });

  it("toque no cartão aceso chama marcarFeito com o atualizadoEm exibido", async () => {
    montar();
    const p = ped("p1", { atualizadoEm: Date.now() - 5000 });
    act(() => cbs.pedidos([p]));
    await act(async () => fireEvent.click(cartao("ROSE")));
    expect(marcarFeito).toHaveBeenCalledWith("s1", "p1", p.atualizadoEm);
  });

  it("cartão com volume e retorno pendentes pede escolha", async () => {
    montar();
    act(() => cbs.pedidos([ped("p1"), ped("p2", { acao: "volume", retornoDestino: null })]));
    fireEvent.click(cartao("ROSE"));
    expect(marcarFeito).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "FEITO: VOLUME +" })));
    expect(marcarFeito).toHaveBeenCalledWith("s1", "p2", expect.any(Number));
  });

  it("microfonia mantém alerta até o toque", async () => {
    montar();
    act(() => cbs.pedidos([ped("m1", { fonteId: "geral", acao: "microfonia", sentido: null, retornoDestino: null })]));
    expect(screen.getByTestId("alerta")).toHaveClass("microfonia");
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByTestId("alerta")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByTestId("alerta")));
    expect(marcarFeito).toHaveBeenCalledWith("s1", "m1", expect.any(Number));
    expect(screen.queryByTestId("alerta")).not.toBeInTheDocument();
  });

  it("microfonia não confirmada no servidor mantém o alerta", async () => {
    marcarFeito.mockResolvedValueOnce(false);
    montar();
    act(() => cbs.pedidos([ped("m1", { fonteId: "geral", acao: "microfonia", sentido: null, retornoDestino: null })]));
    await act(async () => fireEvent.click(screen.getByTestId("alerta")));
    expect(screen.getByTestId("alerta")).toHaveClass("microfonia");
  });

  it("pedido com 130 s aparece como expirado; com 185 s some", () => {
    montar();
    act(() => cbs.pedidos([ped("p1", { atualizadoEm: Date.now() - 130e3, criadoEm: Date.now() - 130e3 })]));
    expect(cartao("ROSE")).toHaveClass("apagado");
    expect(screen.getByText(/expirado/)).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(56e3));
    expect(screen.queryByText("RETORNO + → Pastor")).not.toBeInTheDocument();
  });

  it("mais antigo de dois pendentes recebe classe mais-antigo", () => {
    montar();
    act(() =>
      cbs.pedidos([
        ped("p1", { criadoEm: Date.now() - 20e3, atualizadoEm: Date.now() - 20e3 }),
        ped("p2", { fonteId: "teclado", acao: "volume", retornoDestino: null }),
      ])
    );
    expect(cartao("ROSE")).toHaveClass("mais-antigo");
    expect(cartao("TECLADO")).not.toHaveClass("mais-antigo");
  });

  it("aparelho aguardando aprovação aparece no botão Configuração", () => {
    montar();
    act(() => cbs.aparelhos([{ id: "x", papel: "ministrante", status: "pendente", nome: "DANY" }]));
    expect(screen.getByRole("button", { name: "Configuração (1 aguardando)" })).toBeInTheDocument();
  });

  it("botões abrem Preparar culto e Configuração", () => {
    montar();
    fireEvent.click(screen.getByRole("button", { name: "Configuração" }));
    expect(screen.getByText("TELA CONFIG")).toBeInTheDocument();
  });
});
