import { describe, it, expect } from "vitest";
import { esGestion, listaSolicitudes, rolesDe } from "./permisos";

describe("permisos: una sola fuente para roles y listas", () => {
  it("los roles de una pantalla salen del menú", () => {
    expect(rolesDe("/catalogos")).toEqual(["administrador", "talento_humano"]);
    expect(rolesDe("/cuentas")).toEqual(["administrador"]);
    expect(rolesDe("/no-existe")).toEqual([]);
  });
  it("Talento Humano y Administrador son gestión; Jefe y Funcionario no", () => {
    expect(esGestion("talento_humano")).toBe(true);
    expect(esGestion("administrador")).toBe(true);
    expect(esGestion("jefe")).toBe(false);
    expect(esGestion(undefined)).toBe(false);
  });
  it("«Volver» de una solicitud va a la lista que corresponde (como Latacunga, enlace fijo)", () => {
    expect(listaSolicitudes("funcionario", true)).toBe("/mis-solicitudes");
    expect(listaSolicitudes("talento_humano", true)).toBe("/mis-solicitudes");
    expect(listaSolicitudes("talento_humano", false)).toBe("/solicitudes");
    expect(listaSolicitudes("jefe", false)).toBe("/por-aprobar");
  });
});
