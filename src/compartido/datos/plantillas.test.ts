import { describe, it, expect } from "vitest";
import ExcelJS from "exceljs";
import { crearPlantilla, columnasDe, leerPlantilla, mensajeDeError } from "./plantillas";
import { ErrorPlantilla } from "../utilidades/archivoTabular";
import { textos } from "../textos/textos";

const LISTAS = {
  ...textos.importacion.listas,
  cargos: ["Bombero", "Sargento"],
  departamentos: ["Operaciones"],
  regimenes: ["LOSEP"],
  horarios: ["Operativo 24h"],
};
const titulos = (tipo: "personal" | "timbres" | "saldos") => columnasDe(tipo).map((c) => c.titulo);

/** Un .xlsx con la hoja «Datos» y las filas dadas (la primera es el encabezado). */
async function archivo(filas: unknown[][], hoja = "Datos", nombre = "plantilla.xlsx") {
  const libro = new ExcelJS.Workbook();
  const h = libro.addWorksheet(hoja);
  filas.forEach((f) => h.addRow(f));
  const bytes = new Uint8Array(await libro.xlsx.writeBuffer());
  const f = new File([bytes], nombre);
  Object.defineProperty(f, "arrayBuffer", { value: async () => bytes.buffer });
  return f;
}
const filaPersonal = [
  "Pérez Andrade María",
  "Cédula",
  "0912345678",
  "",
  "Bombero",
  "Operaciones",
  "Operativo",
  "LOSEP",
  "Operativo 24h",
  "31/01/2024",
];

describe("plantilla de Excel", () => {
  it("trae las hojas Datos, Instrucciones y Listas", async () => {
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(new Uint8Array(await crearPlantilla("personal", LISTAS)).buffer);
    expect(libro.worksheets.map((h) => h.name)).toEqual(["Datos", "Instrucciones", "Listas"]);
  });
  it.each(["personal", "timbres"] as const)(
    "la hoja Datos de %s tiene las columnas exactas",
    async (tipo) => {
      const libro = new ExcelJS.Workbook();
      await libro.xlsx.load(new Uint8Array(await crearPlantilla(tipo, LISTAS)).buffer);
      expect(libro.getWorksheet("Datos")?.getRow(1).values).toEqual([undefined, ...titulos(tipo)]);
    },
  );
  it("las columnas con opciones tienen lista desplegable", async () => {
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(new Uint8Array(await crearPlantilla("personal", LISTAS)).buffer);
    const datos = libro.getWorksheet("Datos");
    const cargo = titulos("personal").indexOf("Cargo") + 1;
    expect(datos?.getCell(2, cargo).dataValidation.type).toBe("list");
    expect(datos?.getCell(500, cargo).dataValidation.type).toBe("list");
    expect(datos?.getCell(2, 1).dataValidation).toBeUndefined();
    expect(libro.getWorksheet("Listas")?.getCell("A2").value).toBe("Cédula");
  });
  it("las celdas son de texto para no perder el cero del documento", async () => {
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(new Uint8Array(await crearPlantilla("personal", LISTAS)).buffer);
    expect(libro.getWorksheet("Datos")?.getColumn(3).numFmt).toBe("@");
  });
});

describe("lectura estricta de la plantilla", () => {
  it("acepta la plantilla llena y guarda el número de fila del archivo", async () => {
    const filas = await leerPlantilla(
      await archivo([titulos("personal"), filaPersonal, [], filaPersonal]),
      "personal",
    );
    expect(filas.map((f) => f.fila)).toEqual([2, 4]);
    expect(filas[0]?.valores).toMatchObject({
      nombres: "Pérez Andrade María",
      documento: "0912345678",
      correo: "",
      fecha_ingreso: "31/01/2024",
    });
  });
  it("las celdas vacías con formato más allá de la última columna no cuentan", async () => {
    const filas = await leerPlantilla(
      await archivo([titulos("personal"), [...filaPersonal, "", ""]]),
      "personal",
    );
    expect(filas).toHaveLength(1);
  });
  it("pasa las fechas y horas reales de Excel a texto", async () => {
    const fecha = new Date(Date.UTC(2026, 10, 2));
    const hora = new Date(Date.UTC(1899, 11, 30, 8, 5));
    const filas = await leerPlantilla(
      await archivo([titulos("timbres"), ["BCL-001", fecha, hora, "Entrada"]]),
      "timbres",
    );
    expect(filas[0]?.valores).toEqual({
      codigo: "BCL-001",
      fecha: "2026-11-02",
      hora: "08:05",
      tipo: "Entrada",
    });
  });
  it("las fórmulas se leen como texto sin evaluar", async () => {
    const filas = await leerPlantilla(
      await archivo([titulos("timbres"), [{ formula: "1+1", result: 2 }, "", "", ""]]),
      "timbres",
    );
    expect(filas[0]?.valores["codigo"]).toBe("=1+1");
  });
  it("rechaza un archivo sin la hoja Datos", async () => {
    await expect(
      leerPlantilla(await archivo([titulos("personal"), filaPersonal], "Hoja1"), "personal"),
    ).rejects.toThrow(textos.importacion.sinHoja);
  });
  it("rechaza un archivo que no es la plantilla", async () => {
    await expect(
      leerPlantilla(
        await archivo([
          ["nombre", "edad"],
          ["Ana", "30"],
        ]),
        "personal",
      ),
    ).rejects.toThrow(textos.importacion.noEsPlantilla);
  });
  it("dice qué columnas faltan", async () => {
    const sin = titulos("personal").filter((t) => t !== "Cargo");
    await expect(leerPlantilla(await archivo([sin, []]), "personal")).rejects.toThrow("Cargo");
  });
  it("dice qué columnas sobran", async () => {
    await expect(
      leerPlantilla(
        await archivo([[...titulos("personal"), "Observación"], filaPersonal]),
        "personal",
      ),
    ).rejects.toThrow("Observación");
  });
  it("rechaza las columnas en otro orden", async () => {
    const t = titulos("timbres");
    await expect(
      leerPlantilla(
        await archivo([
          [t[1], t[0], t[2], t[3]],
          ["", "", "", ""],
        ]),
        "timbres",
      ),
    ).rejects.toThrow(textos.importacion.ordenColumnas);
  });
  it("rechaza un archivo sin filas", async () => {
    await expect(leerPlantilla(await archivo([titulos("personal")]), "personal")).rejects.toThrow(
      textos.importacion.sinFilas,
    );
  });
  it("rechaza datos escritos fuera de las columnas de la plantilla", async () => {
    await expect(
      leerPlantilla(
        await archivo([titulos("timbres"), ["BCL-001", "", "", "", "extra"]]),
        "timbres",
      ),
    ).rejects.toThrow(textos.importacion.noEsPlantilla);
  });
  it("rechaza más de 5000 filas", async () => {
    const filas = Array.from({ length: 5001 }, () => ["BCL-001", "02/11/2026", "08:00", "Entrada"]);
    await expect(
      leerPlantilla(await archivo([titulos("timbres"), ...filas]), "timbres"),
    ).rejects.toThrow(ErrorPlantilla);
  });
  it.each(["datos.csv", "datos.xlsm", "datos.xls"])("rechaza %s: solo .xlsx", async (nombre) => {
    await expect(
      leerPlantilla(await archivo([titulos("timbres")], "Datos", nombre), "timbres"),
    ).rejects.toThrow(textos.importacion.error);
  });
  it("rechaza archivos de más de 10 MB", async () => {
    await expect(
      leerPlantilla(new File([new Uint8Array(10485761)], "x.xlsx"), "timbres"),
    ).rejects.toThrow(textos.importacion.error);
  });
});

describe("mensajes de error por columna", () => {
  const general = (c: string) => `general ${c}`;
  it("nombra la columna de la plantilla", () =>
    expect(
      mensajeDeError("personal", { campo: "cargo", codigo: "FUERA_DE_CATALOGO" }, general),
    ).toBe("Columna «Cargo»: general FUERA_DE_CATALOGO"));
  it("traduce el id del catálogo al nombre de la columna", () =>
    expect(
      mensajeDeError("personal", { campo: "regimen_id", codigo: "FUERA_DE_CATALOGO" }, general),
    ).toContain("«Régimen laboral»"));
  it("usa el mensaje propio de la columna si existe", () =>
    expect(mensajeDeError("timbres", { campo: "hora", codigo: "FECHAS_INVALIDAS" }, general)).toBe(
      "Columna «Hora»: Escríbala como 08:30.",
    ));
});

describe("plantilla de saldos de vacaciones", () => {
  const titulosSaldos = columnasDe("saldos").map((c) => c.titulo);
  it("trae a todo el personal ya escrito y deja vacía la columna de días", async () => {
    const libro = new ExcelJS.Workbook();
    const bytes = await crearPlantilla("saldos", LISTAS, [
      ["BCL-001", "Pérez Andrade María", ""],
      ["BCL-002", "Pozo Cruz Luis", ""],
    ]);
    await libro.xlsx.load(new Uint8Array(bytes).buffer);
    const datos = libro.getWorksheet("Datos");
    expect(datos?.getRow(1).values).toEqual([undefined, ...titulosSaldos]);
    expect(datos?.getCell(2, 1).value).toBe("BCL-001");
    expect(datos?.getCell(3, 2).value).toBe("Pozo Cruz Luis");
    expect(datos?.getCell(2, 3).value ?? "").toBe("");
  });
  it("se lee con su código y sus días", async () => {
    const filas = await leerPlantilla(
      await archivo([titulosSaldos, ["BCL-001", "Pérez Andrade María", "12,5"]]),
      "saldos",
    );
    expect(filas[0]?.valores).toEqual({
      codigo: "BCL-001",
      nombres: "Pérez Andrade María",
      dias: "12,5",
    });
  });
  it("rechaza una plantilla de otra carga", async () => {
    await expect(
      leerPlantilla(
        await archivo([titulos("timbres"), ["BCL-001", "31/01/2026", "08:00", "Entrada"]]),
        "saldos",
      ),
    ).rejects.toBeInstanceOf(ErrorPlantilla);
  });
  it("sus mensajes de error son propios de la carga de saldos", () => {
    const m = mensajeDeError("saldos", { campo: "codigo", codigo: "AUTOAPROBACION" }, () => "x");
    expect(m).toContain("Su propio saldo");
    const d = mensajeDeError("saldos", { campo: "dias", codigo: "CAMPO_REQUERIDO" }, () => "x");
    expect(d).toContain("12,5");
    // el mensaje de código desconocido de timbres no se mezcla con el de saldos
    const c = mensajeDeError("saldos", { campo: "codigo", codigo: "FUERA_DE_CATALOGO" }, () => "x");
    expect(c).not.toContain("administrativa");
  });
});
