import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";
import { FONTES_PADRAO } from "../../src/domain/fontesPadrao.js";

vi.mock("../../src/firebase.js", () => ({ agoraServidor: () => Date.now() }));
vi.mock("../../src/services/escalaExterna.js", () => ({
  lerEscalaLouvor: vi.fn(),
  lerCultosExtras: vi.fn(async () => []),
}));
vi.mock("../../src/services/sessoes.js", () => ({
  iniciarSessao: vi.fn(async () => "id"),
  ultimaSessao: vi.fn(async () => null),
}));

import PrepararCulto from "../../src/pages/PrepararCulto.jsx";
import { lerEscalaLouvor } from "../../src/services/escalaExterna.js";
import { iniciarSessao, ultimaSessao } from "../../src/services/sessoes.js";

const ESCALA = [
  { funcao: "MINISTRANTE", pessoaNome: "CRIS" },
  { funcao: "BVOCAL 1", pessoaNome: "ROSE" },
  { funcao: "MESA DE SOM", pessoaNome: "ALAN" },
];

async function montar(props = {}) {
  const onPronto = vi.fn();
  render(<PrepararCulto uid="op" sessao={null} fontes={FONTES_PADRAO} onPronto={onPronto} onConfig={() => {}} {...props} />);
  await act(async () => {});
  await act(async () => {});
  return { onPronto };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-13T17:30:00"));
  lerEscalaLouvor.mockResolvedValue(ESCALA);
});
afterEach(() => vi.useRealTimers());

describe("PrepararCulto", () => {
  it("com escala carregada sugere CRIS no sem fio verde e Pastor no sem fio vermelho", async () => {
    await montar();
    expect(lerEscalaLouvor).toHaveBeenCalledWith({ data: "2026-12-13", turno: "noite" });
    expect(screen.getByLabelText("Sem fio verde")).toHaveValue("CRIS");
    expect(screen.getByLabelText("Com fio verde")).toHaveValue("ROSE");
    expect(screen.getByLabelText("Sem fio vermelho")).toHaveValue("Pastor");
    expect(screen.getByLabelText("Com fio azul")).toHaveValue("");
    expect(screen.getByText("Mesa de som na escala: ALAN")).toBeInTheDocument();
  });

  it("sem culto agora mostra o próximo", async () => {
    vi.setSystemTime(new Date("2026-12-13T13:30:00"));
    await montar();
    expect(screen.getByText(/Próximo culto/)).toBeInTheDocument();
    expect(lerEscalaLouvor).toHaveBeenCalledWith({ data: "2026-12-13", turno: "noite" });
  });

  it("falha na escala usa última configuração e mostra o aviso", async () => {
    lerEscalaLouvor.mockRejectedValue(new Error("offline"));
    ultimaSessao.mockResolvedValue({ atribuicoes: { "sf-verde": "DANIELA" }, ministranteFonteId: "sf-verde" });
    await montar();
    expect(screen.getByText(/Não foi possível ler a escala/)).toBeInTheDocument();
    expect(screen.getByLabelText("Sem fio verde")).toHaveValue("DANIELA");
  });

  it("editar nome e Iniciar culto chama iniciarSessao com as atribuições editadas", async () => {
    const { onPronto } = await montar();
    fireEvent.change(screen.getByLabelText("Com fio azul"), { target: { value: "zema" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Iniciar culto" })));
    const arg = iniciarSessao.mock.calls[0][0];
    expect(arg.culto.id).toBe("2026-12-13-noite");
    expect(arg.ministranteFonteId).toBe("sf-verde");
    expect(arg.atribuicoes).toMatchObject({ "sf-verde": "CRIS", "fio-verde": "ROSE", "fio-azul": "ZEMA", "fio-vermelho": null });
    expect(onPronto).toHaveBeenCalled();
  });

  it("sessão sem microfone do ministrante usa o da vaga MINISTRANTE", async () => {
    await montar({ sessao: { id: "2026-12-13-noite", atribuicoes: { "sf-verde": "CRIS" }, ministranteFonteId: null } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Atualizar culto" })));
    expect(iniciarSessao.mock.calls[0][0].ministranteFonteId).toBe("sf-verde");
  });

  it("culto já ativo começa com as atribuições da sessão", async () => {
    await montar({
      sessao: { id: "2026-12-13-noite", atribuicoes: { "sf-verde": "MIRIAN" }, ministranteFonteId: "sf-verde" },
    });
    expect(screen.getByLabelText("Sem fio verde")).toHaveValue("MIRIAN");
    expect(screen.getByRole("button", { name: "Atualizar culto" })).toBeInTheDocument();
  });
});
