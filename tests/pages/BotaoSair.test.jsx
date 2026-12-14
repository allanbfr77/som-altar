import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

vi.mock("../../src/services/aparelhos.js", () => ({ sairDoAparelho: vi.fn(async () => {}) }));

import BotaoSair from "../../src/components/BotaoSair.jsx";
import { sairDoAparelho } from "../../src/services/aparelhos.js";

beforeEach(() => vi.clearAllMocks());

describe("BotaoSair", () => {
  it("pede confirmação antes de sair", () => {
    const recarregar = vi.fn();
    render(<BotaoSair uid="u1" recarregar={recarregar} />);
    fireEvent.click(screen.getByText("Sair"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Cancelar"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(sairDoAparelho).not.toHaveBeenCalled();
    expect(recarregar).not.toHaveBeenCalled();
  });

  it("confirmar sai e recarrega para a escolha de papel", async () => {
    const recarregar = vi.fn();
    render(<BotaoSair uid="u1" recarregar={recarregar} />);
    fireEvent.click(screen.getByText("Sair"));
    fireEvent.click(screen.getByText("Confirmar saída"));
    await waitFor(() => expect(recarregar).toHaveBeenCalled());
    expect(sairDoAparelho).toHaveBeenCalledWith("u1");
  });

  it("recarrega mesmo se a saída falhar", async () => {
    sairDoAparelho.mockRejectedValueOnce(new Error("x"));
    const recarregar = vi.fn();
    render(<BotaoSair uid="u1" recarregar={recarregar} />);
    fireEvent.click(screen.getByText("Sair"));
    fireEvent.click(screen.getByText("Confirmar saída"));
    await waitFor(() => expect(recarregar).toHaveBeenCalled());
  });
});
