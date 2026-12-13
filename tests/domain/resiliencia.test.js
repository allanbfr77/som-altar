import { describe, it, expect, vi } from "vitest";
import { ouvirResiliente } from "../../src/services/util.js";

describe("ouvirResiliente", () => {
  it("reassina 3 s depois de um erro e para ao cancelar", () => {
    vi.useFakeTimers();
    const erros = [];
    const assinar = vi.fn((aoErro) => {
      erros.push(aoErro);
      return () => {};
    });
    const cancelar = ouvirResiliente(assinar);
    expect(assinar).toHaveBeenCalledTimes(1);
    erros[0](new Error("permission-denied"));
    vi.advanceTimersByTime(3000);
    expect(assinar).toHaveBeenCalledTimes(2);
    cancelar();
    erros[1](new Error("x"));
    vi.advanceTimersByTime(5000);
    expect(assinar).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});
