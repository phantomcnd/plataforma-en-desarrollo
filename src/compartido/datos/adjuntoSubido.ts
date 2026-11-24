export type BucketAdjunto = "adjuntos-solicitudes" | "adjuntos-novedades";
/** Un respaldo ya subido que todavía no se guardó con ninguna solicitud: de qué archivo, para quién y en qué lugar es. */
export type AdjuntoSubido = {
  bucket: BucketAdjunto;
  empleado: string;
  archivo: File;
  ruta: string;
};
/**
 * ¿Sirve el respaldo ya subido para este intento? Solo si es el mismo archivo, para la misma persona y en el mismo
 * lugar: si cambió cualquiera de los tres, la ruta anterior no vale y hay que subirlo de nuevo.
 */
export const adjuntoReutilizable = (
  subido: AdjuntoSubido | undefined,
  bucket: BucketAdjunto,
  empleado: string,
  archivo: File,
): subido is AdjuntoSubido =>
  Boolean(
    subido &&
    subido.bucket === bucket &&
    subido.empleado === empleado &&
    subido.archivo === archivo,
  );
