import { describe, it, expect } from "vitest";
import { errorAmigable } from "./errores";
import { ErrorServidor } from "../datos/rpc";
import { validarAdjunto } from "../datos/adjuntos";
import { leerArchivo } from "./archivoTabular";
import { numeroOpcional } from "./numeroOpcional";
import { crearLibro } from "../datos/plantillasExcel";
import { textos } from "../textos/textos";
import ExcelJS from "exceljs";
describe("Grupo 1: detalle de errores", () => {
  it("muestra los días solicitados y disponibles del servidor", () => {
    const texto = errorAmigable(new ErrorServidor("SALDO_INSUFICIENTE", '{"n":5,"m":3}'));
    expect(texto).toContain("5 días");
    expect(texto).toContain("3 disponibles");
  });
  it("traduce tipo y conserva fechas del cruce", () => {
    expect(
      errorAmigable(
        new ErrorServidor(
          "CRUCE_FECHAS",
          '{"tipo":"vacaciones","desde":"2026-11-20","hasta":"2026-11-22"}',
        ),
      ),
    ).toContain("Vacaciones del 2026-11-20 al 2026-11-22");
  });
  it("el detalle incompleto nunca muestra marcadores", () =>
    expect(errorAmigable(new ErrorServidor("CRUCE_FECHAS", "{}"))).not.toContain("{"));
  it("un fallo de red indica conexión", () =>
    expect(errorAmigable(new TypeError("Failed to fetch"))).toBe(textos.errores.ERROR_CONEXION));
});
describe("Grupo 3: valores numéricos", () => {
  it("vacío es undefined, no cero", () => expect(numeroOpcional("")).toBeUndefined());
  it("cero explícito permanece cero", () => expect(numeroOpcional("0")).toBe(0));
});
describe("Grupo 8: adjuntos y Excel", () => {
  it.each(["application/pdf", "image/jpeg", "image/png"])(
    "acepta únicamente tipo permitido %s",
    (tipo) =>
      expect(validarAdjunto(new File(["dato"], "falso.exe", { type: tipo }))).toMatch(
        /^(pdf|jpg|png)$/,
      ),
  );
  it("rechaza tipo no permitido", () =>
    expect(() => validarAdjunto(new File(["dato"], "x.pdf", { type: "text/html" }))).toThrow(
      "ARCHIVO_INVALIDO",
    ));
  it("rechaza adjunto de más de 10 MB", () =>
    expect(() =>
      validarAdjunto(new File([new Uint8Array(10485761)], "x.pdf", { type: "application/pdf" })),
    ).toThrow("ARCHIVO_INVALIDO"));
  it("rechaza macros", async () =>
    await expect(leerArchivo(new File(["dato"], "x.xlsm"))).rejects.toThrow());
  it("plantilla de timbres tiene columnas exactas del contrato", async () => {
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(
      new Uint8Array(await crearLibro(textos.tandaFinal.plantillaTimbres)).buffer,
    );
    expect(libro.worksheets[0]?.getRow(1).values).toEqual([
      undefined,
      "codigo",
      "fecha",
      "hora",
      "tipo",
    ]);
  });
  it("plantilla de personal conserva ceros como texto", async () => {
    const datos = await crearLibro(["documento", "motivo"], [["00123", "CEDULA_INVALIDA"]]);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(new Uint8Array(datos).buffer);
    expect(libro.worksheets[0]?.getCell("A2").value).toBe("00123");
  });
  it("fórmulas se leen como texto sin evaluar", async () => {
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet("SITAP");
    hoja.addRow(["nombres"]);
    hoja.addRow([{ formula: "1+1", result: 2 }]);
    const buffer = new Uint8Array(await libro.xlsx.writeBuffer());
    const archivo = new File([buffer], "x.xlsx");
    Object.defineProperty(archivo, "arrayBuffer", { value: async () => buffer.buffer });
    expect(await leerArchivo(archivo)).toEqual([{ nombres: "=1+1" }]);
  });
});
