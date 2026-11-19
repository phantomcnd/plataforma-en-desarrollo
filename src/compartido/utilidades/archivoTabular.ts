import { textos } from "../textos/textos";
export function leerCsv(texto: string): string[][] {
  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = "";
  let comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (c === '"') {
      if (comillas && texto[i + 1] === '"') {
        celda += '"';
        i++;
      } else comillas = !comillas;
    } else if (c === "," && !comillas) {
      fila.push(celda);
      celda = "";
    } else if (c === "\n" && !comillas) {
      fila.push(celda.replace(/\r$/, ""));
      filas.push(fila);
      fila = [];
      celda = "";
    } else celda += c;
  }
  if (celda || fila.length) {
    fila.push(celda.replace(/\r$/, ""));
    filas.push(fila);
  }
  return filas;
}
export async function leerArchivo(file: File): Promise<Record<string, string>[]> {
  if (file.size > 10485760 || !/\.(xlsx|csv)$/i.test(file.name))
    throw new Error(textos.importacion.error);
  let filas: string[][];
  if (/\.csv$/i.test(file.name)) filas = leerCsv(await file.text());
  else {
    const { default: ExcelJS } = await import("exceljs");
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(await file.arrayBuffer());
    filas = [];
    libro.worksheets[0]?.eachRow((row) => {
      const celdas: string[] = [];
      row.eachCell({ includeEmpty: true }, (celda, n) => {
        celdas[n - 1] =
          celda.type === ExcelJS.ValueType.Formula
            ? "=" + String((celda.value as { formula?: string }).formula ?? "")
            : celda.text;
      });
      filas.push(celdas);
    });
  }
  if (filas.length > 5001) throw new Error(textos.importacion.error);
  const encabezado = filas.shift() ?? [];
  return filas
    .filter((f) => f.some(Boolean))
    .map((f) => Object.fromEntries(encabezado.map((k, i) => [k, f[i] ?? ""])));
}
