import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
/**
 * Elimina a una persona creada por error (solo el Administrador, y solo si no tiene cuenta usada ni movimientos:
 * lo decide la base en `eliminar_funcionario`). Después borra las cuentas de acceso que nunca se usaron.
 */
const entrada = z
  .object({ empleadoId: z.string().uuid(), motivo: z.string().min(10).max(500) })
  .strict();
type Respuesta = { error: string | null; detalles?: string | undefined; cuentaQuedo: boolean };
export const eliminarPersona = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => entrada.parse(input))
  .handler(async ({ data, context }): Promise<Respuesta> => {
    const r = await context.supabase.rpc("eliminar_funcionario", {
      p_empleado_id: data.empleadoId,
      p_motivo: data.motivo,
    });
    if (r.error) return { error: r.error.message, detalles: r.error.details, cuentaQuedo: false };
    const correos = new Set((r.data ?? []).map((c) => c.toLowerCase()));
    if (!correos.size) return { error: null, cuentaQuedo: false };
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const lista = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (lista.error) throw lista.error;
      let quedo = false;
      for (const u of lista.data.users) {
        if (!u.email || !correos.has(u.email.toLowerCase())) continue;
        // Solo se borran cuentas que nunca ingresaron: una cuenta usada no se toca.
        if (u.last_sign_in_at) quedo = true;
        else await supabaseAdmin.auth.admin.deleteUser(u.id);
      }
      return { error: null, cuentaQuedo: quedo };
    } catch (e) {
      console.error("[eliminarPersona]", e instanceof Error ? e.message : e);
      return { error: null, cuentaQuedo: true };
    }
  });
