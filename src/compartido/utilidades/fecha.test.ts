import { describe, expect, it } from "vitest";
import { fechaCorta, fechaLarga, horaCorta } from "./fecha";
import { valor } from "./valor";
describe("fechas en español", () => {
  it("la fecha larga no se corre un día por la zona horaria", () => {
    expect(fechaLarga("2026-10-03")).toBe("3 de octubre de 2026");
    expect(fechaLarga("2026-01-01")).toBe("1 de enero de 2026");
  });
  it("lo que no es fecha se devuelve igual", () => expect(fechaLarga("Limpieza")).toBe("Limpieza"));
  it("la fecha corta va en día/mes/año", () => {
    expect(fechaCorta("2026-10-03")).toBe("03/10/2026");
    expect(fechaCorta("BCL-021")).toBeNull();
    expect(fechaCorta("2026-13-45T99:99")).toBeNull();
  });
  it("la fecha con hora se muestra en hora de Ecuador", () =>
    expect(fechaCorta("2026-10-03T14:05:00Z")).toBe("03/10/2026 09:05"));
  it("las listas muestran fechas en español y no tocan otros datos", () => {
    expect(valor("2026-10-03")).toBe("03/10/2026");
    expect(valor("BCL-021")).toBe("BCL-021");
    expect(valor(null)).toBe("No registrado");
  });
  it("los días con decimales se muestran con 2 como máximo (como Latacunga)", () => {
    expect(valor(33.082191780821915)).toBe("33,08");
    expect(valor(32.75)).toBe("32,75");
    expect(valor(30)).toBe("30");
    expect(valor(2026)).toBe("2026");
  });
});
describe("horas", () => {
  it("quita los segundos", () => {
    expect(horaCorta("08:00:00")).toBe("08:00");
    expect(horaCorta("17:30")).toBe("17:30");
    expect(horaCorta("BCL-021")).toBeNull();
  });
  it("las listas muestran horas legibles", () => expect(valor("08:00:00")).toBe("08:00"));
});
