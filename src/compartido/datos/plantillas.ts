import type { Worksheet } from "exceljs";
import { textos } from "../textos/textos";
import { interpolar } from "../utilidades/plantilla";
import { ErrorPlantilla, leerTabla } from "../utilidades/archivoTabular";
import { descargar } from "./exportar";
import { llamarRpc, TODAS, type Lista } from "./rpc";

/** Las plantillas de Excel que acepta el sistema: personal, timbres y saldos de vacaciones. */
export type TipoPlantilla = "personal" | "timbres" | "saldos";
type Columna = {
  readonly clave: string;
  readonly titulo: string;
  readonly obligatoria: boolean;
  readonly ayuda: string;
  readonly ejemplo: string;
  readonly lista?: string;
};
export type FilaLeida = { fila: number; valores: Record<string, string> };

const TIPO_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const FILAS_CON_LISTA = 1000;
const MAXIMO_FILAS = 5000;
const t = textos.importacion;

export const columnasDe = (tipo: TipoPlantilla): readonly Columna[] => t.columnas[tipo];

/** Opciones de cada lista desplegable (nombres de los catálogos activos y las listas fijas). */
async function cargarListas(tipo: TipoPlantilla): Promise<Record<string, readonly string[]>> {
  const nombres = async (catalogo: string) => {
    const r = await llamarRpc<Lista>("listar_catalogo", { p_catalogo: catalogo, p_limite: TODAS });
    return r.filas.filter((f) => f["activo"]).map((f) => String(f["nombre"]));
  };
  if (tipo !== "personal") return t.listas;
  const [cargos, departamentos, regimenes, horarios] = await Promise.all([
    nombres("cargos"),
    nombres("departamentos"),
    nombres("regimenes"),
    nombres("horarios"),
  ]);
  return { ...t.listas, cargos, departamentos, regimenes, horarios };
}

const letra = (n: number) => String.fromCharCode(64 + n);

/** Arma la plantilla: hoja «Datos» con listas desplegables, «Instrucciones» y «Listas». */
export async function crearPlantilla(
  tipo: TipoPlantilla,
  listas: Record<string, readonly string[]>,
  filasIniciales: readonly (readonly string[])[] = [],
): Promise<Uint8Array<ArrayBuffer>> {
  const { default: ExcelJS } = await import("exceljs");
  const libro = new ExcelJS.Workbook();
  const datos = libro.addWorksheet(t.hojaDatos);
  const instrucciones = libro.addWorksheet(t.hojaInstrucciones);
  const hojaListas = libro.addWorksheet(t.hojaListas);
  const columnas = columnasDe(tipo);

  datos.addRow(columnas.map((c) => c.titulo)).font = { bold: true };
  filasIniciales.forEach((f) => datos.addRow([...f]));
  datos.views = [{ state: "frozen", ySplit: 1 }];
  columnas.forEach((_, i) => {
    datos.getColumn(i + 1).width = 26;
    datos.getColumn(i + 1).numFmt = "@";
  });
  let columnaLista = 0;
  columnas.forEach((c, i) => {
    const opciones = c.lista ? (listas[c.lista] ?? []) : [];
    if (!c.lista || !opciones.length) return;
    columnaLista += 1;
    hojaListas.getCell(1, columnaLista).value = c.titulo;
    hojaListas.getCell(1, columnaLista).font = { bold: true };
    hojaListas.getColumn(columnaLista).width = 30;
    opciones.forEach((o, j) => (hojaListas.getCell(j + 2, columnaLista).value = o));
    const rango = `'${t.hojaListas}'!$${letra(columnaLista)}$2:$${letra(columnaLista)}$${opciones.length + 1}`;
    for (let fila = 2; fila <= FILAS_CON_LISTA + 1; fila++)
      datos.getCell(fila, i + 1).dataValidation = {
        type: "list",
        allowBlank: true,
        formulae: [rango],
        showErrorMessage: true,
        error: t.listaInvalida,
      };
  });

  const i = t.instrucciones;
  instrucciones.getCell(1, 1).value = i.titulo;
  instrucciones.getCell(1, 1).font = { bold: true, size: 14 };
  i.pasos.forEach((p, n) => (instrucciones.getCell(n + 2, 1).value = p));
  const cabecera = i.pasos.length + 3;
  [i.columna, i.obligatoria, i.queEscribir, i.ejemplo].forEach((titulo, n) => {
    instrucciones.getCell(cabecera, n + 1).value = titulo;
    instrucciones.getCell(cabecera, n + 1).font = { bold: true };
  });
  columnas.forEach((c, n) => {
    instrucciones.addRow([c.titulo, c.obligatoria ? i.si : i.no, c.ayuda, c.ejemplo]);
    instrucciones.getCell(cabecera + n + 1, 4).numFmt = "@";
  });
  [26, 16, 80, 30].forEach((ancho, n) => (instrucciones.getColumn(n + 1).width = ancho));
  return new Uint8Array(await libro.xlsx.writeBuffer());
}

/** La plantilla de saldos ya trae a todo el personal activo (código y nombre): solo falta escribir los días. */
async function filasDeSaldos(): Promise<string[][]> {
  const r = await llamarRpc<Lista>("listar_personal", { p_estado: "activo", p_limite: TODAS });
  return r.filas
    .map((f) => [String(f["codigo"] ?? ""), String(f["nombres"] ?? ""), ""])
    .sort((a, b) => (a[0] ?? "").localeCompare(b[0] ?? ""));
}

export async function descargarPlantilla(tipo: TipoPlantilla) {
  const bytes = await crearPlantilla(
    tipo,
    await cargarListas(tipo),
    tipo === "saldos" ? await filasDeSaldos() : [],
  );
  descargar(new Blob([bytes], { type: TIPO_XLSX }), t.archivos[tipo] + ".xlsx");
}

/**
 * Lee un archivo y exige que sea la plantilla: hoja «Datos», con las columnas exactas y en su orden.
 * Devuelve las filas con datos, cada una con su número de fila en el archivo.
 */
export async function leerPlantilla(file: File, tipo: TipoPlantilla): Promise<FilaLeida[]> {
  const columnas = columnasDe(tipo);
  const tabla = await leerTabla(file, t.hojaDatos);
  const encabezado = tabla[0]?.fila === 1 ? [...tabla[0].celdas] : [];
  while (encabezado.length && !encabezado[encabezado.length - 1]) encabezado.pop();
  const esperados = columnas.map((c) => c.titulo);
  if (encabezado.join("\n") !== esperados.join("\n")) {
    const faltan = esperados.filter((x) => !encabezado.includes(x));
    const sobran = encabezado.filter((x) => x && !esperados.includes(x));
    if (faltan.length === esperados.length) throw new ErrorPlantilla(t.noEsPlantilla);
    if (faltan.length)
      throw new ErrorPlantilla(interpolar(t.faltanColumnas, { lista: faltan.join(", ") }));
    if (sobran.length)
      throw new ErrorPlantilla(interpolar(t.sobranColumnas, { lista: sobran.join(", ") }));
    throw new ErrorPlantilla(t.ordenColumnas);
  }
  const filas = tabla.filter((f) => f.fila > 1);
  if (!filas.length) throw new ErrorPlantilla(t.sinFilas);
  const conDatos = (celdas: string[]) => celdas.reduce((n, c, i) => (c ? i + 1 : n), 0);
  if (filas.length > MAXIMO_FILAS || filas.some((f) => conDatos(f.celdas) > columnas.length))
    throw new ErrorPlantilla(filas.length > MAXIMO_FILAS ? t.error : t.noEsPlantilla);
  return filas.map((f) => ({
    fila: f.fila,
    valores: Object.fromEntries(columnas.map((c, n) => [c.clave, f.celdas[n] ?? ""])),
  }));
}

// El servidor nombra tres columnas por su id; en la plantilla se llaman por su nombre.
const CLAVE_DE_CAMPO: Record<string, string> = {
  departamento_id: "departamento",
  regimen_id: "regimen",
  horario_id: "horario",
};

/** «Columna «Cargo»: …» para un error `{campo, codigo}` de la vista previa. */
export function mensajeDeError(
  tipo: TipoPlantilla,
  error: { campo: string; codigo: string },
  mensajeGeneral: (codigo: string) => string,
): string {
  const clave = CLAVE_DE_CAMPO[error.campo] ?? error.campo;
  const columna = columnasDe(tipo).find((c) => c.clave === clave);
  const mensaje =
    t.mensajes[`${tipo}.${clave}.${error.codigo}`] ??
    t.mensajes[`${clave}.${error.codigo}`] ??
    mensajeGeneral(error.codigo);
  return interpolar(t.columna, { columna: columna?.titulo ?? error.campo, mensaje });
}

/** Archivo con solo las filas con error, listo para corregir y volver a subir, y la hoja «Qué corregir». */
export async function descargarErrores(
  tipo: TipoPlantilla,
  filas: { valores: Record<string, string>; fila: number; motivo: string }[],
) {
  const { default: ExcelJS } = await import("exceljs");
  const libro = new ExcelJS.Workbook();
  const columnas = columnasDe(tipo);
  const datos: Worksheet = libro.addWorksheet(t.hojaDatos);
  datos.addRow(columnas.map((c) => c.titulo)).font = { bold: true };
  filas.forEach((f) => datos.addRow(columnas.map((c) => f.valores[c.clave] ?? "")));
  columnas.forEach((_, n) => {
    datos.getColumn(n + 1).width = 26;
    datos.getColumn(n + 1).numFmt = "@";
  });
  const motivos = libro.addWorksheet(t.problemas);
  motivos.addRow([t.filaArchivo, t.problemas]).font = { bold: true };
  filas.forEach((f) => motivos.addRow([f.fila, f.motivo]));
  motivos.getColumn(1).width = 18;
  motivos.getColumn(2).width = 110;
  const bytes = new Uint8Array(await libro.xlsx.writeBuffer());
  descargar(new Blob([bytes], { type: TIPO_XLSX }), t.archivos.errores + ".xlsx");
}
