import type { Cell } from "exceljs";
import { textos } from "../textos/textos";

/** Un archivo que no sirve como plantilla. El mensaje ya está escrito para la persona. */
export class ErrorPlantilla extends Error {}

export type FilaTabla = { fila: number; celdas: string[] };

// Las fechas de Excel llegan como Date en UTC: las de calendario se pasan a «2024-01-31» y las
// horas sueltas (Excel las guarda como 1899-12-30) a «08:30».
function textoDeCelda(celda: Cell, tipoFormula: number): string {
  if (celda.type === tipoFormula)
    return "=" + String((celda.value as { formula?: string }).formula ?? "");
  const v = celda.value;
  if (v instanceof Date) {
    const iso = v.toISOString();
    return v.getUTCFullYear() <= 1900 ? iso.slice(11, 16) : iso.slice(0, 10);
  }
  return celda.text.trim();
}

/** Lee una hoja de un .xlsx como texto, fila por fila (con su número de fila en el archivo). */
export async function leerTabla(file: File, hoja: string): Promise<FilaTabla[]> {
  if (file.size > 10485760 || !/\.xlsx$/i.test(file.name))
    throw new ErrorPlantilla(textos.importacion.error);
  const { default: ExcelJS } = await import("exceljs");
  const libro = new ExcelJS.Workbook();
  try {
    await libro.xlsx.load(await file.arrayBuffer());
  } catch {
    throw new ErrorPlantilla(textos.importacion.noEsPlantilla);
  }
  const datos = libro.getWorksheet(hoja);
  if (!datos) throw new ErrorPlantilla(textos.importacion.sinHoja);
  const filas: FilaTabla[] = [];
  datos.eachRow((row, numero) => {
    const celdas: string[] = [];
    row.eachCell({ includeEmpty: true }, (celda, n) => {
      celdas[n - 1] = textoDeCelda(celda, ExcelJS.ValueType.Formula);
    });
    const completas = Array.from(celdas, (c) => c ?? "");
    if (completas.some(Boolean)) filas.push({ fila: numero, celdas: completas });
  });
  return filas;
}
