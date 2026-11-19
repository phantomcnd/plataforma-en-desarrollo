import { descargar } from "./exportar";
import { textos } from "../textos/textos";
export async function crearLibro(
  columnas: readonly string[],
  filas: unknown[][] = [],
): Promise<Uint8Array> {
  const { default: ExcelJS } = await import("exceljs");
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet(textos.marca);
  hoja.addRow([...columnas]);
  for (const fila of filas) hoja.addRow(fila);
  hoja.columns.forEach((columna) => {
    columna.width = 24;
    columna.numFmt = "@";
  });
  return new Uint8Array(await libro.xlsx.writeBuffer());
}
export async function descargarLibro(columnas: readonly string[], filas: unknown[][] = []) {
  descargar(
    new Blob([new Uint8Array(await crearLibro(columnas, filas))], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    textos.marca + ".xlsx",
  );
}
