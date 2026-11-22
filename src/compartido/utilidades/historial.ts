import type { Fila } from "../datos/rpc";
import { textos } from "../textos/textos";

const t = textos.historial;
const rotulos: Record<string, string> = textos.campos;

/** Nombres a la vista de los datos que cambiaron; los que no tienen rótulo propio (internos) no se muestran. */
function cambiados(campos: unknown): string[] {
  if (!Array.isArray(campos)) return [];
  const nombres = campos.map((c) => rotulos[String(c)]).filter((n): n is string => Boolean(n));
  return [...new Set(nombres)];
}

/**
 * Deja una fila del historial lista para mostrar: «Se actualizó la ficha: Cargo, Departamento» en lugar
 * de «UPDATE», y «Sin motivo» cuando no hay motivo (como el historial de Latacunga: evento, dónde y
 * qué datos cambiaron). No cambia las demás claves.
 */
export function presentarHistorial(f: Fila): Fila {
  const accion = t.acciones[String(f["accion"]) as keyof typeof t.acciones] ?? t.acciones.UPDATE;
  const sobre = t.sobre[String(f["tabla"]) as keyof typeof t.sobre] ?? t.generico;
  const cambios = f["accion"] === "UPDATE" ? cambiados(f["campos"]) : [];
  const motivo = typeof f["motivo"] === "string" && f["motivo"].trim() ? f["motivo"] : t.sinMotivo;
  return {
    ...f,
    accion: `${accion} ${sobre}${cambios.length ? `: ${cambios.join(", ")}` : ""}`,
    motivo,
  };
}
