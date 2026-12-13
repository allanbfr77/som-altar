import { describe, it, expect } from "vitest";
import { cultoAtual, listarCultosDoMes } from "../../src/domain/culto.js";
import { sugerirAtribuicoes, operadorDaEscala } from "../../src/domain/atribuicao.js";
import { estaOnline } from "../../src/domain/presenca.js";
import { FONTES_PADRAO } from "../../src/domain/fontesPadrao.js";

const d = (s) => new Date(s); // horário local

describe("cultoAtual", () => {
  it("domingo 17:30 é o culto da noite", () => {
    const { atual } = cultoAtual(d("2026-12-13T17:30:00"), []);
    expect(atual).toMatchObject({ id: "2026-12-13-noite", data: "2026-12-13", turno: "noite" });
    expect(atual.inicio.getHours()).toBe(18);
    expect(atual.fim.getHours()).toBe(22);
  });

  it("domingo 13:30 sem culto, próximo é domingo noite", () => {
    const r = cultoAtual(d("2026-12-13T13:30:00"), []);
    expect(r.atual).toBeNull();
    expect(r.proximo.id).toBe("2026-12-13-noite");
  });

  it("domingo 09:00 é o culto da manhã", () => {
    expect(cultoAtual(d("2026-12-13T09:00:00"), []).atual.turno).toBe("manhã");
  });

  it("quarta 19:30 turno único", () => {
    const { atual } = cultoAtual(d("2026-12-16T19:30:00"), []);
    expect(atual).toMatchObject({ data: "2026-12-16", turno: "único" });
  });

  it("extra numa sexta 19:00 é atual com o nome do extra", () => {
    const extras = [{ data: "2026-12-18", turno: "único", nome: "Vigília" }];
    const { atual } = cultoAtual(d("2026-12-18T19:00:00"), extras);
    expect(atual).toMatchObject({ data: "2026-12-18", turno: "único", nome: "Vigília" });
  });

  it("domingo 22:50 ainda é noite (fim + 1h)", () => {
    expect(cultoAtual(d("2026-12-13T22:50:00"), []).atual?.turno).toBe("noite");
    expect(cultoAtual(d("2026-12-13T23:30:00"), []).atual).toBeNull();
  });

  it("listarCultosDoMes inclui domingos, quartas e extras em ordem", () => {
    const lista = listarCultosDoMes("2026-12", [{ data: "2026-12-18", turno: "único", nome: "Vigília" }]);
    const ids = lista.map((c) => c.id);
    expect(ids).toContain("2026-12-06-manhã");
    expect(ids).toContain("2026-12-16-único");
    expect(ids).toContain("2026-12-18-único");
    expect(ids.indexOf("2026-12-16-único")).toBeLessThan(ids.indexOf("2026-12-18-único"));
  });
});

describe("sugerirAtribuicoes", () => {
  const escala = [
    { funcao: "MINISTRANTE", pessoaNome: "CRIS" },
    { funcao: "BVOCAL 1", pessoaNome: "ROSE" },
    { funcao: "BVOCAL 3", pessoaNome: "MIRIAN" },
    { funcao: "MESA DE SOM", pessoaNome: "ALAN" },
  ];

  it("liga vagas da escala aos microfones", () => {
    const r = sugerirAtribuicoes(FONTES_PADRAO, escala);
    expect(r.atribuicoes).toEqual({
      "sf-verde": "CRIS",
      "fio-verde": "ROSE",
      "fio-vermelho": null,
      "fio-amarelo": "MIRIAN",
      "fio-azul": null,
      "sf-vermelho": "Pastor",
    });
    expect(r.ministranteFonteId).toBe("sf-verde");
  });

  it("operadorDaEscala acha a mesa de som", () => {
    expect(operadorDaEscala(escala)).toBe("ALAN");
    expect(operadorDaEscala([])).toBeNull();
  });
});

describe("estaOnline", () => {
  it("online até 45 s", () => {
    const agora = 1_000_000;
    expect(estaOnline(agora - 44_000, agora)).toBe(true);
    expect(estaOnline(agora - 46_000, agora)).toBe(false);
    expect(estaOnline(null, agora)).toBe(false);
  });
});
