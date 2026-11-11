import { z } from "zod";
import type { Empleado, Horario } from "./sitap";

export const camposPersonal = [
  ["codigo", "Código"], ["nombres", "Nombres y apellidos"], ["identificacion", "Identificación"],
  ["cargo", "Cargo"], ["departamento", "Departamento"], ["tipo_personal", "Tipo de personal"],
  ["fecha_ingreso", "Fecha de ingreso"], ["horario_id", "Horario"], ["estado", "Estado"],
  ["correo", "Correo institucional"], ["jefe_inmediato", "Jefe inmediato"],
  ["regimen", "Régimen laboral"], ["saldo_vacaciones", "Saldo de vacaciones"],
] as const;
export type CampoPersonal = typeof camposPersonal[number][0];
export type MapeoPersonal = Partial<Record<CampoPersonal, number>>;
export type DatosPersonal = Partial<Pick<Empleado, CampoPersonal>>;
export type FilaPersonal = { fila: number; id?: string | undefined; nombre: string; codigo: string; datos: DatosPersonal; anterior?: Empleado | undefined; errores: string[]; avisos: string[]; cambios: string[]; accion: "nuevo" | "actualizar" | "sin_cambios" };
export type HojaPersonal = { nombre: string; filas: string[][]; formulas: string[] };
export const normalizar = (s: string) => s.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const alias: Record<CampoPersonal, string[]> = {
  codigo: ["codigo", "codigounico", "codigocolaborador"], nombres: ["nombres", "nombresyapellidos", "apellidosynombres", "nombrecompleto"],
  identificacion: ["identificacion", "cedula", "nidentificacion", "documentoidentidad"], cargo: ["cargo"],
  departamento: ["departamento", "unidaddepartamento", "unidad", "dpto"], tipo_personal: ["tipopersonal", "tipodepersonal", "tipodetrabajo"],
  fecha_ingreso: ["fechaingreso", "fechadeingreso"], horario_id: ["horario", "horarioid", "jornadahorario"],
  estado: ["estado"], correo: ["correo", "correoinstitucional", "email"], jefe_inmediato: ["jefeinmediato"],
  regimen: ["regimen", "regimenlaboral"], saldo_vacaciones: ["saldovacaciones", "saldodevacaciones", "diasdisponibles"],
};
export function mapearCabeceras(headers: string[]): MapeoPersonal {
  return Object.fromEntries(camposPersonal.flatMap(([k]) => {
    const matches = headers.flatMap((h, i) => alias[k].includes(normalizar(h)) ? [i] : []);
    return matches.length === 1 ? [[k, matches[0]]] : [];
  }));
}
export function detectarCabecera(filas: string[][]) {
  let mejor = 0; let score = -1;
  filas.slice(0, 25).forEach((r, i) => { const n = Object.keys(mapearCabeceras(r)).length; if (n > score) { mejor = i; score = n; } });
  return mejor;
}
function fechaValida(s: string): string | null {
  let iso = s;
  const local = s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (local) iso = `${local[3]}-${local[2]?.padStart(2, "0")}-${local[1]?.padStart(2, "0")}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : null;
}
const texto = z.string().trim().min(1).max(250);
const schema = z.object({
  codigo: texto, nombres: texto, identificacion: texto, cargo: texto, departamento: texto,
  tipo_personal: z.enum(["operativo", "administrativo", "servicios"]), fecha_ingreso: z.string().refine(s => !!fechaValida(s)),
  estado: z.enum(["activo", "inactivo"]), correo: z.union([z.literal(""), z.string().email().max(250), z.null()]).optional(),
  jefe_inmediato: z.string().max(250).nullable().optional(), regimen: z.string().max(250).nullable().optional(),
  saldo_vacaciones: z.number().finite().nullable().optional(), horario_id: z.string().uuid().nullable().optional(),
});

export function prepararPersonal(hoja: HojaPersonal, cabecera: number, mapeo: MapeoPersonal, empleados: Empleado[], horarios: Horario[], actualizar: boolean): FilaPersonal[] {
  const seleccion = Object.values(mapeo);
  if (new Set(seleccion).size !== seleccion.length) throw new Error("Una columna no puede asignarse a dos campos.");
  const data = hoja.filas.slice(cabecera + 1).flatMap((r, i) => r.some(c => c.trim()) ? [{ r, fila: cabecera + i + 2 }] : []);
  if (!data.length) throw new Error("La hoja no contiene registros después del encabezado.");
  if (data.length > 2000) throw new Error("Divida el archivo en lotes de hasta 2.000 colaboradores.");
  const lista: FilaPersonal[] = data.map(({ r, fila }) => {
    const errores: string[] = []; const avisos: string[] = [];
    const values = Object.fromEntries(camposPersonal.flatMap(([k]) => {
      const col = mapeo[k]; const v = col === undefined ? "" : (r[col] ?? "").trim();
      return v ? [[k, v]] : [];
    })) as Partial<Record<CampoPersonal, string>>;
    const code = values.codigo; const iden = values.identificacion;
    const matches = empleados.filter(e => (code && normalizar(e.codigo) === normalizar(code)) || (iden && normalizar(e.identificacion) === normalizar(iden)));
    const existente = matches.length === 1 ? matches[0] : undefined;
    if (!code && !iden) errores.push("Indique código o identificación para reconocer al colaborador.");
    if (matches.length > 1) errores.push("El código y la identificación corresponden a diferentes colaboradores.");
    if (!existente && values.nombres && empleados.some(e => normalizar(e.nombres) === normalizar(values.nombres ?? ""))) errores.push("Existe un colaborador con el mismo nombre: revise su código e identificación.");
    if (existente && !actualizar) errores.push("El colaborador ya existe; habilite la actualización para modificarlo.");
    const datos: DatosPersonal = {};
    for (const [k, v] of Object.entries(values) as [CampoPersonal, string][]) {
      const col = mapeo[k];
      if (col !== undefined && hoja.formulas.includes(`${fila - 1}:${col}`)) errores.push(`${camposPersonal.find(c => c[0] === k)?.[1]} contiene una fórmula; reemplace por un valor validado.`);
      if (k === "fecha_ingreso") { const iso = fechaValida(v); if (!iso) errores.push("Fecha de ingreso inválida; use AAAA-MM-DD o DD/MM/AAAA."); else datos.fecha_ingreso = iso; }
      else if (k === "saldo_vacaciones") { const n = Number(v.replace(",", ".")); if (!Number.isFinite(n)) errores.push("Saldo de vacaciones inválido."); else { datos.saldo_vacaciones = n; avisos.push("Saldo informado: confirmar días validados antes de guardar."); } }
      else if (k === "horario_id") {
        const found = horarios.filter(h => h.id === v || normalizar(h.nombre) === normalizar(v));
        const horario = found[0];
        if (found.length !== 1 || !horario) errores.push("Horario no encontrado o ambiguo: use el nombre exacto o UUID."); else datos.horario_id = horario.id;
      } else if (k === "tipo_personal" || k === "estado") datos[k] = v.toLowerCase();
      else datos[k] = v;
    }
    if (!existente) { datos.estado ??= "activo"; datos.tipo_personal ??= "administrativo"; }
    const effective = { ...existente, ...datos };
    const parsed = schema.safeParse(effective);
    if (!parsed.success) for (const issue of parsed.error.issues) { const key = issue.path[0]; const label = camposPersonal.find(c => c[0] === key)?.[1] ?? String(key); errores.push(`${label}: ${effective[key as CampoPersonal] == null || effective[key as CampoPersonal] === "" ? "campo obligatorio" : "valor inválido"}.`); }
    const cambios = camposPersonal.filter(([k]) => k in datos && (!existente || datos[k] !== existente[k])).map(([k]) => k);
    if (existente && !cambios.length) avisos.push("Sin cambios respecto al registro actual.");
    return { fila, id: existente?.id, nombre: values.nombres ?? existente?.nombres ?? "—", codigo: code ?? existente?.codigo ?? "—", datos, anterior: existente, errores: [...new Set(errores)], avisos, cambios, accion: existente ? cambios.length ? "actualizar" : "sin_cambios" : "nuevo" };
  });
  const vistos = new Map<string, FilaPersonal[]>();
  for (const f of lista) for (const key of [f.id ? `uuid:${f.id}` : "", f.datos.codigo ? `codigo:${normalizar(f.datos.codigo)}` : "", f.datos.identificacion ? `id:${normalizar(f.datos.identificacion)}` : ""]) {
    if (key) vistos.set(key, [...(vistos.get(key) ?? []), f]);
  }
  for (const grupo of vistos.values()) if (grupo.length > 1) for (const f of grupo) { const msg = `Duplicado en el archivo (filas ${grupo.map(g => g.fila).join(", ")}).`; if (!f.errores.includes(msg)) f.errores.push(msg); }
  return lista;
}

export function lotePersonal(filas: FilaPersonal[]) {
  if (!filas.length || filas.some(f => f.errores.length)) throw new Error("Corrija todos los errores antes de importar.");
  return filas.filter(f => f.accion !== "sin_cambios").map(f => ({ id: f.id ?? null, datos: f.datos, anterior: f.anterior ?? null }));
}

export async function leerArchivoPersonal(file: File): Promise<HojaPersonal[]> {
  if (!/\.(xlsx|csv)$/i.test(file.name)) throw new Error("Seleccione un archivo .xlsx o .csv.");
  if (file.size > 10 * 1024 * 1024) throw new Error("El archivo no debe superar 10 MB.");
  const XLSX = await import("xlsx");
  const buffer = await file.arrayBuffer();
  const csv = /\.csv$/i.test(file.name);
  const wb = csv ? XLSX.read(new TextDecoder("utf-8", { fatal: true }).decode(buffer), { type: "string", raw: true }) : XLSX.read(buffer, { type: "array", cellDates: true });
  return wb.SheetNames.map(nombre => {
    const s = wb.Sheets[nombre]; if (!s || !s["!ref"]) return { nombre, filas: [], formulas: [] };
    const range = XLSX.utils.decode_range(s["!ref"]);
    if (range.e.r > 10000 || range.e.c > 1000) throw new Error("La hoja supera los límites de lectura (10.000 filas / 1.000 columnas).");
    const filas: string[][] = []; const formulas: string[] = [];
    for (let row = 0; row <= range.e.r; row++) {
      const values: string[] = [];
      for (let col = 0; col <= range.e.c; col++) {
        const cell = s[XLSX.utils.encode_cell({ r: row, c: col })];
        if (cell?.f) formulas.push(`${row}:${col}`);
        values.push(cell?.v instanceof Date ? `${cell.v.getUTCFullYear()}-${String(cell.v.getUTCMonth() + 1).padStart(2, "0")}-${String(cell.v.getUTCDate()).padStart(2, "0")}` : String(cell?.w ?? cell?.v ?? ""));
      }
      filas.push(values);
    }
    return { nombre, filas, formulas };
  });
}

export async function descargarPlantillaPersonal(horarios: Horario[]) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([camposPersonal.map(([k]) => k)]);
  ws["!cols"] = camposPersonal.map(([k]) => ({ wch: k === "nombres" ? 38 : 24 }));
  XLSX.utils.book_append_sheet(wb, ws, "Colaboradores");
  const notas = [
    ["Campo", "Formato / criterio"],
    ["codigo / identificacion", "Texto. Conservar ceros iniciales. Código e identificación obligatorios en altas; al actualizar basta uno para reconocer el registro."],
    ["nombres / cargo / departamento / fecha_ingreso", "Obligatorios en altas. Fechas AAAA-MM-DD o DD/MM/AAAA."],
    ["tipo_personal", "operativo, administrativo o servicios. En altas sin valor: administrativo."],
    ["estado", "activo o inactivo. En altas sin valor: activo."],
    ["horario_id", "UUID o nombre exacto de un horario existente. Consultar hoja Horarios."],
    ["saldo_vacaciones", "Días validados, numéricos. No ingresar fórmulas ni calcular a partir de permisos."],
    ["correo / jefe_inmediato / regimen", "Opcionales. Correo válido."],
    ["Actualizaciones", "Columnas ausentes o celdas vacías conservan los datos previos. Se mantiene el UUID y todo su historial. No asigna cuentas ni roles."],
    ["Seguridad", "Una fila con errores bloquea todo el lote. Se requiere revisión y confirmación de Talento Humano."],
  ];
  const info = XLSX.utils.aoa_to_sheet(notas); info["!cols"] = [{ wch: 48 }, { wch: 110 }];
  XLSX.utils.book_append_sheet(wb, info, "Instrucciones");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(horarios.map(h => ({ UUID: h.id, Horario: h.nombre, Entrada: h.hora_entrada, Salida: h.hora_salida }))), "Horarios");
  XLSX.writeFile(wb, "SITAP_Plantilla_Colaboradores.xlsx");
}