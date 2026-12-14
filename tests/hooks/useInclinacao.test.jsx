import { describe, it, expect, afterEach } from "vitest";
import { render } from "@testing-library/react";
import { useInclinacao } from "../../src/hooks/useInclinacao.js";

function Tela() {
  useInclinacao();
  return null;
}

afterEach(() => {
  delete window.DeviceOrientationEvent;
  document.documentElement.style.removeProperty("--gx");
});

describe("useInclinacao", () => {
  it("sem giroscópio não faz nada", () => {
    render(<Tela />);
    expect(document.documentElement.style.getPropertyValue("--gx")).toBe("");
  });

  it("acompanha a inclinação e limpa ao sair", () => {
    window.DeviceOrientationEvent = function () {};
    const { unmount } = render(<Tela />);
    for (let i = 0; i < 20; i++) {
      const e = new Event("deviceorientation");
      Object.assign(e, { gamma: 30, beta: 45 });
      window.dispatchEvent(e);
    }
    expect(Number(document.documentElement.style.getPropertyValue("--gx"))).toBeGreaterThan(0.9);
    unmount();
    expect(document.documentElement.style.getPropertyValue("--gx")).toBe("");
  });
});
