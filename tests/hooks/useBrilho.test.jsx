import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import BotaoBrilho from "../../src/components/BotaoBrilho.jsx";

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.brilho;
});

describe("brilho suave", () => {
  it("alterna o modo, marca o <html> e salva no aparelho", () => {
    render(<BotaoBrilho />);
    expect(document.documentElement.dataset.brilho).toBe("normal");
    expect(screen.getByRole("button", { name: "Brilho suave" })).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByRole("button", { name: "Brilho suave" }));
    expect(document.documentElement.dataset.brilho).toBe("suave");
    expect(localStorage.getItem("som-altar:brilho")).toBe("suave");
    expect(screen.getByRole("button", { name: "Brilho suave" })).toHaveAttribute("aria-pressed", "true");
  });

  it("lembra a escolha ao abrir de novo", () => {
    localStorage.setItem("som-altar:brilho", "suave");
    render(<BotaoBrilho />);
    expect(document.documentElement.dataset.brilho).toBe("suave");
  });
});
