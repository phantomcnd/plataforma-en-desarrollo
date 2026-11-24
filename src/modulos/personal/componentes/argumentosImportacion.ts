import { LIMITE_PETICION } from "@/compartido/datos/limites";
import type { TipoPlantilla } from "@/compartido/datos/plantillas";

/**
 * Lo que se manda al servidor al confirmar una carga. Se arma en UN solo lugar: el mismo objeto que se envía es el que se
 * mide contra el límite (el servidor mide exactamente `JSON.stringify(args)`), así el aviso del cliente y el rechazo del
 * servidor nunca discrepan.
 * `huella`: la de la vista previa (solo la trae la carga de personal); sin ella el servidor no puede saber qué se vio.
 */
export function argumentosConfirmar(
  tipo: TipoPlantilla,
  filas: Record<string, string>[],
  archivo: string,
  sobrescribir: boolean,
  huella?: string,
): Record<string, unknown> {
  return {
    p_filas: filas,
    p_archivo: archivo,
    ...(tipo === "personal" ? { p_sobrescribir_existentes: sobrescribir } : {}),
    ...(huella ? { p_huella: huella } : {}),
  };
}

/** Lo que mide el servidor: el texto del objeto de argumentos. */
export const pesoDeArgumentos = (args: Record<string, unknown>): number =>
  JSON.stringify(args).length;

export const excedeLimite = (args: Record<string, unknown>): boolean =>
  pesoDeArgumentos(args) > LIMITE_PETICION;

/** Marcador del largo de una huella (32 caracteres) para medir antes de tener la vista previa. */
const HUELLA_DE_MEDIDA = "0".repeat(32);

/**
 * ¿Cabría esta carga al confirmar? Se mide con el caso más largo posible (`false` pesa más que `true` y la huella
 * ya cuenta), para avisar ANTES de la vista previa y no después de que la persona la revisó.
 */
export const cabeAlConfirmar = (
  tipo: TipoPlantilla,
  filas: Record<string, string>[],
  archivo: string,
): boolean => !excedeLimite(argumentosConfirmar(tipo, filas, archivo, false, HUELLA_DE_MEDIDA));
