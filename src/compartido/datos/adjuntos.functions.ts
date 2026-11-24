import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
export const url_adjunto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        bucket: z.enum(["adjuntos-solicitudes", "adjuntos-novedades"]),
        path: z.string().min(1).max(300),
      })
      .strict()
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const r = await context.supabase.storage.from(data.bucket).createSignedUrl(data.path, 60);
    if (r.error || !r.data?.signedUrl) return { error: "SIN_PERMISO", url: null };
    const url = new URL(r.data.signedUrl);
    return { error: null, url: url.pathname + url.search };
  });

/** Un respaldo que se subió pero no se guardó con ninguna solicitud o novedad (no se alcanzó a enviar o se abandonó el formulario). */
const RUTA_SUBIDA = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(pdf|jpg|png)$/;
const UNA_HORA_Y_MEDIA = 90 * 60 * 1000;
export const descartar_adjunto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        bucket: z.enum(["adjuntos-solicitudes", "adjuntos-novedades"]),
        path: z.string().regex(RUTA_SUBIDA),
      })
      .strict()
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    // Solo se descarta lo que quien lo pide puede ver, no está en ninguna solicitud ni novedad y se subió hace poco:
    // nunca un respaldo que ya forma parte de un expediente.
    const visible = await context.supabase.storage.from(data.bucket).createSignedUrl(data.path, 10);
    if (visible.error) return { descartado: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [enSolicitudes, enNovedades] = await Promise.all([
      supabaseAdmin
        .from("solicitudes")
        .select("id", { count: "exact", head: true })
        .eq("adjunto_path", data.path),
      supabaseAdmin
        .from("novedades")
        .select("id", { count: "exact", head: true })
        .eq("adjunto_path", data.path),
    ]);
    if (enSolicitudes.error || enNovedades.error) return { descartado: false };
    if ((enSolicitudes.count ?? 0) > 0 || (enNovedades.count ?? 0) > 0)
      return { descartado: false };
    const [carpeta = "", nombre = ""] = data.path.split("/");
    const lista = await supabaseAdmin.storage
      .from(data.bucket)
      .list(carpeta, { search: nombre, limit: 5 });
    const objeto = lista.data?.find((o) => o.name === nombre);
    const subido = objeto?.created_at ? Date.parse(objeto.created_at) : Number.NaN;
    if (!(Date.now() - subido <= UNA_HORA_Y_MEDIA)) return { descartado: false };
    const r = await supabaseAdmin.storage.from(data.bucket).remove([data.path]);
    return { descartado: !r.error };
  });
