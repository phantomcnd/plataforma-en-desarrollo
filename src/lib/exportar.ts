export async function exportarExcel(titulo: string, filas: Record<string, unknown>[], nombre = titulo) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const safe = filas.map(r => Object.fromEntries(Object.entries(r).map(([k,v]) => [k, typeof v === 'string' && /^[=+@-]/.test(v) ? "'" + v : v])));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(safe), titulo.slice(0,31));
  XLSX.writeFile(wb, `${nombre}.xlsx`);
}
export async function exportarPDF(titulo: string, filas: Record<string, unknown>[], periodo: string) {
  const { jsPDF } = await import('jspdf');
  const { default: autoTable } = await import('jspdf-autotable');
  const doc = new jsPDF({ orientation: 'landscape' });
  doc.setFontSize(18); doc.text(`SITAP | ${titulo}`, 14, 18);
  doc.setFontSize(10); doc.text(periodo, 14, 26);
  const cols = Object.keys(filas[0] ?? {});
  if (filas.length) autoTable(doc, { startY: 32, head: [cols.map(c => c.replace(/_/g,' '))], body: filas.map(r => cols.map(c => String(r[c] ?? '—'))), styles: { fontSize: 7 }, margin: { top: 15, right: 14, bottom: 15, left: 14 } });
  else doc.text('Sin registros en el período seleccionado',14,40);
  doc.save(`${titulo}.pdf`);
}
