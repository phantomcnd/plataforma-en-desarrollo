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
