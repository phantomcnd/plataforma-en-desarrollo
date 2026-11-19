import { describe, it, expect } from "vitest";
import { puedeVer } from "./permisos";
import { errorAmigable } from "./errores";
import { ErrorServidor } from "../datos/rpc";
import { textos } from "../textos/textos";
import { leerCsv, leerArchivo } from "./archivoTabular";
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
describe("errores y archivo", () => {
  it("rechaza archivos de más de 10 MB", async () => {
    const archivo = new File([new Uint8Array(10485761)], "personal.csv");
    await expect(leerArchivo(archivo)).rejects.toThrow();
  });
  it("rechaza más de 5000 filas", async () => {
    const archivo = new File(
      ["documento\n" + Array.from({ length: 5001 }, (_, i) => String(i)).join("\n")],
      "personal.csv",
    );
    await expect(leerArchivo(archivo)).rejects.toThrow();
  });
  it.each(Object.keys(textos.errores))("traduce %s sin exponer el detalle", (codigo) =>
    expect(errorAmigable(new ErrorServidor(codigo, "secreto"))).toBe(
      textos.errores[codigo as keyof typeof textos.errores],
    ),
  );
  it("oculta errores desconocidos", () =>
    expect(errorAmigable(new Error("SQL privado"))).toBe(textos.errores.ERROR_DESCONOCIDO));
  it("CSV conserva ceros y comas entrecomilladas", () =>
    expect(leerCsv('documento,nombres\n001,"Persona, Nombre"')).toEqual([
      ["documento", "nombres"],
      ["001", "Persona, Nombre"],
    ]));
});
