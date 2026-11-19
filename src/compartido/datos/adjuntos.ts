import { supabase } from "@/integrations/supabase/client";
import { ErrorServidor } from "./rpc";
import { url_adjunto } from "./adjuntos.functions";
export type BucketAdjunto = "adjuntos-solicitudes" | "adjuntos-novedades";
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
