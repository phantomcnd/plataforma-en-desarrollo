import type { Fila } from "./rpc";
import { etiqueta, textos } from "../textos/textos";
import { valor } from "../componentes/TablaDatos";
export function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function exportarExcel(filas: Fila[], nombre: string) {
  const { default: ExcelJS } = await import("exceljs");
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet(textos.marca);
  const claves = Object.keys(filas[0] ?? {});
  hoja.addRow(claves.map(etiqueta));
  for (const fila of filas) hoja.addRow(claves.map((k) => valor(fila[k])));
  const buffer = await libro.xlsx.writeBuffer();
  descargar(
    new Blob([new Uint8Array(buffer)], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    nombre + ".xlsx",
  );
}
export async function exportarPDF(filas: Fila[], nombre: string) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: "landscape" });
  doc.text(textos.marca + " | " + nombre, 14, 18);
  const claves = Object.keys(filas[0] ?? {});
  autoTable(doc, {
    startY: 26,
    head: [claves.map(etiqueta)],
    body: filas.map((f) => claves.map((k) => valor(f[k]))),
  });
  doc.save(nombre + ".pdf");
}
