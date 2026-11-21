import { describe, it, expect } from "vitest";
import { puedeVer } from "./permisos";
import { errorAmigable } from "./errores";
import { ErrorServidor } from "../datos/rpc";
import { textos } from "../textos/textos";
describe("permisos del plano", () => {
  it("solo Administrador ve cuentas", () => {
    expect(puedeVer("administrador", "/cuentas")).toBe(true);
    expect(puedeVer("talento_humano", "/cuentas")).toBe(false);
    expect(puedeVer("jefe", "/cuentas")).toBe(false);
    expect(puedeVer("funcionario", "/cuentas")).toBe(false);
  });
  it("Funcionario no ve reportes", () =>
    expect(puedeVer("funcionario", "/indicadores-reportes")).toBe(false));
  it("Jefe ve reportes de equipo", () =>
    expect(puedeVer("jefe", "/indicadores-reportes")).toBe(true));
  it("Talento Humano conserva catálogos", () =>
    expect(puedeVer("talento_humano", "/catalogos")).toBe(true));
});
describe("errores", () => {
  it.each(Object.keys(textos.errores))("traduce %s sin exponer el detalle", (codigo) =>
    expect(errorAmigable(new ErrorServidor(codigo, "secreto"))).toBe(
      textos.errores[codigo as keyof typeof textos.errores],
    ),
  );
  it("oculta errores desconocidos", () =>
    expect(errorAmigable(new Error("SQL privado"))).toBe(textos.errores.ERROR_DESCONOCIDO));
});
