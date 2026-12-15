import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";

let cbAparelho;
vi.mock("../../src/firebase.js", () => ({
  garantirLogin: vi.fn(async () => "u1"),
  renovarLogin: vi.fn(async () => "u2"),
  agoraServidor: () => Date.now(),
}));
vi.mock("../../src/services/aparelhos.js", () => ({
  ouvirAparelho: vi.fn((uid, cb) => {
    cbAparelho = cb;
    return () => {};
  }),
  iniciarHeartbeat: vi.fn(() => () => {}),
  registrarAparelho: vi.fn(async () => {}),
  ativarOperador: vi.fn(async () => {}),
}));
vi.mock("../../src/pages/Ministrante.jsx", () => ({ default: () => <div>TELA MINISTRANTE</div> }));
vi.mock("../../src/pages/Operador.jsx", () => ({ default: () => <div>TELA OPERADOR</div> }));
vi.mock("../../src/hooks/useWakeLock.js", () => ({ useWakeLock: () => {} }));

import App from "../../src/App.jsx";
import { registrarAparelho, ativarOperador } from "../../src/services/aparelhos.js";
import { renovarLogin } from "../../src/firebase.js";

async function montar() {
  render(<App />);
  await act(async () => {});
}
const emitir = (a) => act(() => cbAparelho(a));

beforeEach(() => vi.clearAllMocks());

describe("App", () => {
  it("sem aparelho mostra Entrada", async () => {
    await montar();
    emitir(null);
    expect(screen.getByText("Sou o ministrante")).toBeInTheDocument();
    expect(screen.getByText("Sou o operador")).toBeInTheDocument();
  });

  it("pendente mostra aguardando aprovação", async () => {
    await montar();
    emitir({ papel: "ministrante", nome: "CRIS", status: "pendente" });
    expect(screen.getByText("Aguardando aprovação do operador")).toBeInTheDocument();
  });

  it("escrita pendente do heartbeat não desmonta a tela já confirmada", async () => {
    await montar();
    emitir({ papel: "ministrante", nome: "CRIS", status: "aprovado", pendenteEscrita: false });
    expect(screen.getByText("TELA MINISTRANTE")).toBeInTheDocument();
    emitir({ papel: "ministrante", nome: "CRIS", status: "aprovado", pendenteEscrita: true });
    expect(screen.getByText("TELA MINISTRANTE")).toBeInTheDocument();
  });

  it("aparelho removido volta para Entrada", async () => {
    await montar();
    emitir({ papel: "ministrante", nome: "CRIS", status: "aprovado" });
    expect(screen.getByText("TELA MINISTRANTE")).toBeInTheDocument();
    emitir(null);
    expect(screen.getByText("Sou o ministrante")).toBeInTheDocument();
  });

  it("aprovação ainda não confirmada pelo servidor não abre a tela", async () => {
    await montar();
    emitir({ papel: "operador", nome: "ALAN", status: "aprovado", pendenteEscrita: true });
    expect(screen.queryByText("TELA OPERADOR")).not.toBeInTheDocument();
    emitir({ papel: "operador", nome: "ALAN", status: "aprovado", pendenteEscrita: false });
    expect(screen.getByText("TELA OPERADOR")).toBeInTheDocument();
  });

  it("operador aprovado renderiza Operador", async () => {
    await montar();
    emitir({ papel: "operador", nome: "ALAN", status: "aprovado" });
    expect(screen.getByText("TELA OPERADOR")).toBeInTheDocument();
  });

  it("ministrante se registra com o nome digitado", async () => {
    await montar();
    emitir(null);
    fireEvent.click(screen.getByText("Sou o ministrante"));
    fireEvent.change(screen.getByLabelText("Seu nome"), { target: { value: "Cris" } });
    await act(async () => fireEvent.click(screen.getByText("Pedir acesso")));
    expect(registrarAparelho).toHaveBeenCalledWith({ papel: "ministrante", nome: "Cris" });
  });

  it("código errado avisa mesmo depois da tela ter trocado", async () => {
    await montar();
    emitir(null);
    let rejeitar;
    ativarOperador.mockImplementationOnce(() => new Promise((_, rej) => (rejeitar = rej)));
    fireEvent.click(screen.getByText("Sou o operador"));
    fireEvent.change(screen.getByLabelText("Seu nome"), { target: { value: "Alan" } });
    fireEvent.change(screen.getByLabelText("Código de ativação (opcional)"), { target: { value: "0000" } });
    await act(async () => fireEvent.click(screen.getByText("Ativar")));
    emitir({ papel: "operador", nome: "ALAN", status: "aprovado", pendenteEscrita: true });
    expect(screen.getByText("Confirmando acesso…")).toBeInTheDocument();
    emitir(null);
    await act(async () => rejeitar(new Error("permission-denied")));
    expect(screen.getByText("Código inválido.")).toBeInTheDocument();
  });

  it("operador ativa com código", async () => {
    await montar();
    emitir(null);
    fireEvent.click(screen.getByText("Sou o operador"));
    fireEvent.change(screen.getByLabelText("Seu nome"), { target: { value: "Alan" } });
    fireEvent.change(screen.getByLabelText("Código de ativação (opcional)"), { target: { value: "4321" } });
    await act(async () => fireEvent.click(screen.getByText("Ativar")));
    expect(ativarOperador).toHaveBeenCalledWith({ nome: "Alan", codigo: "4321" });
  });

  const negada = () => Object.assign(new Error("negado"), { code: "permission-denied" });
  async function ativarComo(codigo) {
    await montar();
    emitir(null);
    fireEvent.click(screen.getByText("Sou o operador"));
    fireEvent.change(screen.getByLabelText("Seu nome"), { target: { value: "Alan" } });
    fireEvent.change(screen.getByLabelText("Código de ativação (opcional)"), { target: { value: codigo } });
    await act(async () => fireEvent.click(screen.getByText("Ativar")));
  }

  it("ativação negada por permissão tenta de novo com identidade nova", async () => {
    ativarOperador.mockRejectedValueOnce(negada());
    await ativarComo("3387");
    expect(renovarLogin).toHaveBeenCalledTimes(1);
    expect(ativarOperador).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("Código inválido.")).not.toBeInTheDocument();
  });

  it("se a segunda tentativa também for negada, mostra Código inválido", async () => {
    ativarOperador.mockRejectedValueOnce(negada()).mockRejectedValueOnce(negada());
    await ativarComo("0000");
    expect(renovarLogin).toHaveBeenCalledTimes(1);
    expect(ativarOperador).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Código inválido.")).toBeInTheDocument();
  });

  it("falha de rede não renova a identidade", async () => {
    ativarOperador.mockRejectedValueOnce(Object.assign(new Error("x"), { code: "unavailable" }));
    await ativarComo("3387");
    expect(renovarLogin).not.toHaveBeenCalled();
    expect(screen.getByText(/Não foi possível enviar \(unavailable\)/)).toBeInTheDocument();
  });
});
