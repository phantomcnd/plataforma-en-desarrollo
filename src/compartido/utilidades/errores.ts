import { textos } from "../textos/textos";
import { ErrorServidor } from "../datos/rpc";
import { plantillasErrores } from "../textos/plantillasErrores";
import { etiqueta } from "../textos/textos";
import { interpolar } from "./plantilla";
import { fechaCorta, horaCorta } from "./fecha";
export function errorAmigable(error: unknown): string {
  if (error instanceof ErrorServidor && error.codigo in textos.errores) {
    let datos: Record<string, unknown> = {};
    try {
      const parsed: unknown = JSON.parse(error.datos ?? "{}");
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
        datos = parsed as Record<string, unknown>;
    } catch {
      /* Un detalle no estructurado nunca se muestra. */
    }
    const plantilla = plantillasErrores[error.codigo];
    if (plantilla) {
      const claves = [...plantilla.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);
      if (claves.every((k) => k && datos[k] !== undefined && datos[k] !== null)) {
        for (const k of ["tipo", "unidad", "estado", "campo", "catalogo"]) {
          const traducido = etiqueta(String(datos[k] ?? ""));
          if (traducido !== textos.comun.noRegistrado) datos[k] = traducido;
        }
        for (const k of Object.keys(datos)) {
          const v = datos[k];
          if (typeof v === "string") datos[k] = fechaCorta(v) ?? horaCorta(v) ?? v;
        }
        return interpolar(plantilla, datos);
      }
    }
    return textos.errores[error.codigo as keyof typeof textos.errores];
  }
  if (error instanceof TypeError) return textos.errores.ERROR_CONEXION;
  return textos.errores.ERROR_DESCONOCIDO;
}
