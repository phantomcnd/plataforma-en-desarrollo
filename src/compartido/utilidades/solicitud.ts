import type { Fila } from "../datos/rpc";
import { textos } from "../textos/textos";
import { horaCorta } from "./fecha";
import { interpolar } from "./plantilla";
import { valor } from "./valor";

const cifra = new Intl.NumberFormat("es-EC", { maximumFractionDigits: 2 });

/** «1 día», «2,5 días», «1 hora», «6 horas». */
export function duracion(cantidad: unknown, unidad: unknown): string {
  const n = Number(cantidad);
  const p = textos.panel;
  if (unidad === "horas")
    return n === 1 ? p.duracionHora : interpolar(p.duracionHoras, { n: cifra.format(n) });
  return n === 1 ? p.duracionDia : interpolar(p.duracionDias, { n: cifra.format(n) });
}

/** «03/11/2026» o, si la solicitud tiene hora, «03/11/2026 08:00». */
function momento(fecha: unknown, hora: unknown): string {
  const h = typeof hora === "string" ? horaCorta(hora) : null;
  return [valor(fecha), h].filter(Boolean).join(" ");
}

/**
 * Deja una fila de solicitud lista para mostrar: el nombre del permiso (si es un permiso), el desde y el
 * hasta con su hora cuando la tienen, y la duración en palabras. No cambia las demás claves (id, estado…).
 */
export function presentarSolicitud(f: Fila): Fila {
  return {
    ...f,
    tipo: typeof f["tipo_permiso"] === "string" ? f["tipo_permiso"] : valor(f["tipo"]),
    fecha_desde: momento(f["fecha_desde"], f["hora_desde"]),
    fecha_hasta: momento(f["fecha_hasta"], f["hora_hasta"]),
    duracion:
      f["tipo"] === "justificacion" || f["cantidad"] == null
        ? null
        : duracion(f["cantidad"], f["unidad"]),
  };
}
