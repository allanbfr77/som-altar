import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { useColunas } from "../../src/hooks/useColunas.js";
import CartaoFonte from "../../src/components/CartaoFonte.jsx";

function Mostra() {
  return <span>{useColunas()}</span>;
}

afterEach(() => vi.unstubAllGlobals());

describe("grade e toque", () => {
  it("celular deitado usa 4 colunas, em pé 3", () => {
    const mq = (matches) => vi.fn(() => ({ matches, addEventListener: () => {}, removeEventListener: () => {} }));
    window.matchMedia = mq(true);
    const { unmount } = render(<Mostra />);
    expect(screen.getByText("4")).toBeInTheDocument();
    unmount();
    window.matchMedia = mq(false);
    render(<Mostra />);
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("toque no bloco vibra rápido", () => {
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    render(<CartaoFonte fonte={{ id: "v1", tipo: "voz", nome: "Com fio verde", cor: "#0f0" }} titulo="ANA" onClick={() => {}} />);
    fireEvent.pointerDown(screen.getByRole("button"));
    expect(vibrate).toHaveBeenCalledWith(12);
  });
});
