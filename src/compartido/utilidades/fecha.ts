const SOLO_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
const CON_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const ZONA = "America/Guayaquil";
const larga = new Intl.DateTimeFormat("es-EC", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const conHora = new Intl.DateTimeFormat("es-EC", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: ZONA,
});
/** «2026-10-03» → «3 de octubre de 2026». Si no es una fecha, devuelve el texto tal cual. */
export function fechaLarga(iso: string): string {
  const m = SOLO_FECHA.exec(iso);
  return m ? larga.format(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))) : iso;
}
const SOLO_HORA = /^(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/;
/** «08:00:00» → «08:00». Si no es una hora, devuelve null. */
export function horaCorta(texto: string): string | null {
  const m = SOLO_HORA.exec(texto);
  return m ? `${m[1]}:${m[2]}` : null;
}
/** Fechas de las listas: «2026-10-03» → «03/10/2026»; «2026-10-03T14:05:00Z» → «03/10/2026 09:05». Otro texto: null. */
export function fechaCorta(texto: string): string | null {
  const m = SOLO_FECHA.exec(texto);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  if (!CON_HORA.test(texto)) return null;
  const f = new Date(texto);
  return Number.isNaN(f.getTime()) ? null : conHora.format(f).replace(",", "");
}
const ecuador = new Intl.DateTimeFormat("sv-SE", {
  timeZone: ZONA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
/** Fecha y hora de Ecuador como las escribe un campo «datetime-local»: «2026-11-22T08:05». */
export const ahoraEcuador = () => ecuador.format(new Date()).replace(" ", "T");
/** Fecha de hoy en Ecuador: «2026-11-22». */
export const hoyEcuador = () => ahoraEcuador().slice(0, 10);
