export interface AsistenciaCalc {
  empleado_id: string;
  fecha: string;
  entrada_prog: string | null;
  salida_prog: string | null;
  min_atraso: number;
  min_salida_anticipada: number;
  min_no_trabajados: number;
  estado: string;
}

/** Minutos programados de una jornada; soporta turnos que cruzan la medianoche. */
export function minutosJornada(entrada: string | null, salida: string | null): number {
  if (!entrada || !salida) return 0;
  const toMin = (t: string) => {
    const [h = 0, m = 0] = t.split(":").map(Number);
    return h * 60 + m;
  };
  let diff = toMin(salida) - toMin(entrada);
  if (diff <= 0) diff += 24 * 60;
  return diff;
}

export interface Indicadores {
  registros: number;
  atrasos: number;
  minutosAtraso: number;
  ausencias: number;
  incompletos: number;
  justificados: number;
  horasProgramadas: number;
  horasNoTrabajadas: number;
  tasaAusentismo: number; // %
  cumplimientoJornada: number; // %
  puntualidad: number; // %
}

export function calcularIndicadores(rows: AsistenciaCalc[]): Indicadores {
  let prog = 0;
  let noTrab = 0;
  let minAtraso = 0;
  let atrasos = 0;
  let ausencias = 0;
  let incompletos = 0;
  let justificados = 0;
  for (const r of rows) {
    prog += minutosJornada(r.entrada_prog, r.salida_prog);
    noTrab += r.min_no_trabajados;
    minAtraso += r.min_atraso;
    if (r.estado === "atraso" || r.min_atraso > 0) atrasos++;
    if (r.estado === "ausencia_por_verificar") ausencias++;
    if (r.estado === "incompleto") incompletos++;
    if (r.estado === "justificado") justificados++;
  }
  const n = rows.length;
  const tasa = prog > 0 ? (noTrab / prog) * 100 : 0;
  return {
    registros: n,
    atrasos,
    minutosAtraso: minAtraso,
    ausencias,
    incompletos,
    justificados,
    horasProgramadas: Math.round((prog / 60) * 10) / 10,
    horasNoTrabajadas: Math.round((noTrab / 60) * 10) / 10,
    tasaAusentismo: Math.round(tasa * 100) / 100,
    cumplimientoJornada: prog > 0 ? Math.round((100 - tasa) * 100) / 100 : 0,
    puntualidad: n > 0 ? Math.round(((n - atrasos) / n) * 10000) / 100 : 0,
  };
}

/** Días calendario entre dos fechas (inclusive). */
export function diasCalendario(inicio: string, fin: string): number {
  const a = new Date(inicio.slice(0, 10) + "T00:00:00");
  const b = new Date(fin.slice(0, 10) + "T00:00:00");
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86400000) + 1);
}

export function toCSV(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0] ?? {});
  const esc = (v: unknown) => {
    const raw = v == null ? "" : String(v);
    const s = /^[=+@-]/.test(raw) ? "'" + raw : raw;
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}

export function parseCSV(text: string): Record<string, string>[] {
  const clean = text.replace(/^\uFEFF/, "");
  const sep = (clean.split("\n")[0] ?? "").includes(";") ? ";" : ",";
  const rows: string[][] = []; let row: string[] = []; let value = ""; let quoted = false;
  for (let i=0; i<clean.length; i++) {
    const c = clean[i];
    if (c === '"') { if (quoted && clean[i+1] === '"') { value += '"'; i++; } else quoted = !quoted; }
    else if (c === sep && !quoted) { row.push(value.trim()); value=""; }
    else if (c === "\n" && !quoted) { row.push(value.trim()); if (row.some(Boolean)) rows.push(row); row=[]; value=""; }
    else if (c !== "\r") value += c;
  }
  row.push(value.trim()); if (row.some(Boolean)) rows.push(row);
  const head = (rows.shift() ?? []).map(h=>h.toLowerCase());
  return rows.map(r=>Object.fromEntries(head.map((h,i)=>[h,r[i]??""])));
}
