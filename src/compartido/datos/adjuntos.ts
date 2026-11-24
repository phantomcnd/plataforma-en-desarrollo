import { supabase } from "@/integrations/supabase/client";
import { ErrorServidor } from "./rpc";
import { descartar_adjunto, url_adjunto } from "./adjuntos.functions";
export { adjuntoReutilizable, type AdjuntoSubido, type BucketAdjunto } from "./adjuntoSubido";
import type { AdjuntoSubido, BucketAdjunto } from "./adjuntoSubido";
export function validarAdjunto(archivo: File): string {
  const extension = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" }[
    archivo.type
  ];
  if (!extension || archivo.size > 10485760 || archivo.size === 0)
    throw new ErrorServidor("ARCHIVO_INVALIDO");
  return extension;
}
export async function subirAdjunto(bucket: BucketAdjunto, empleado: string, archivo: File) {
  const extension = validarAdjunto(archivo);
  const path = `${empleado}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, archivo, { upsert: false, contentType: archivo.type });
  if (error) throw new ErrorServidor("ARCHIVO_INVALIDO");
  return path;
}
export async function urlAdjunto(bucket: BucketAdjunto, path: string) {
  const r = await url_adjunto({ data: { bucket, path } });
  if (r.error || !r.url) throw new ErrorServidor("SIN_PERMISO");
  return import.meta.env["VITE_SUPABASE_URL"] + r.url;
}

/** Pide al servidor que quite un respaldo subido que quedó sin usar. No molesta a quien guarda: si falla, no pasa nada. */
export async function descartarSubido(subido: AdjuntoSubido): Promise<void> {
  try {
    await descartar_adjunto({ data: { bucket: subido.bucket, path: subido.ruta } });
  } catch {
    /* Queda sin referencia; no afecta a la solicitud. */
  }
}
