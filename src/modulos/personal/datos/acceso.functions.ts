import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
/**
 * Talento Humano da acceso a una persona: deja la invitación (rol Funcionario, ligada a la ficha)
 * y crea la cuenta con el correo de la ficha y el documento como contraseña inicial.
 * En el primer ingreso la base activa la cuenta con esa invitación (`activar_cuenta`).
 * Con `datos` crea primero la ficha; con `empleadoId` solo da acceso a una ficha que ya existe.
 */
const entrada = z
  .object({
    empleadoId: z.string().uuid().optional(),
    datos: z.record(z.string(), z.string()).optional(),
  })
  .strict()
  .refine((d) => d.empleadoId || d.datos);
type Respuesta = { error: string | null; detalles?: string | undefined; fichaCreada: boolean };
const fallo = (error: string, detalles?: string, fichaCreada = false): Respuesta => ({
  error,
  detalles,
  fichaCreada,
});
export const crearAcceso = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => entrada.parse(input))
  .handler(async ({ data, context }): Promise<Respuesta> => {
    const { supabase } = context;
    let empleadoId = data.empleadoId;
    if (!empleadoId) {
      const g = await supabase.rpc("guardar_funcionario", { p_datos: data.datos } as never);
      const id = (g.data as { id?: string } | null)?.id;
      if (g.error || !id) return fallo(g.error?.message ?? "ERROR_DESCONOCIDO", g.error?.details);
      empleadoId = id;
    }
    const creada = !data.empleadoId;
    const f = await supabase.rpc("ficha_personal", { p_empleado_id: empleadoId });
    const ficha = (f.data ?? {}) as Record<string, unknown>;
    if (f.error) return fallo(f.error.message, f.error.details, creada);
    const correo = String(ficha["correo"] ?? "")
      .trim()
      .toLowerCase();
    const documento = String(ficha["documento"] ?? "").trim();
    if (ficha["usuario_id"]) return fallo("ESTADO_INVALIDO", undefined, creada);
    if (!correo || !documento) return fallo("CAMPO_REQUERIDO", undefined, creada);
    const inv = await supabase.rpc("invitar_cuenta", {
      p_correo: correo,
      p_rol: "funcionario",
      p_empleado_id: empleadoId,
    });
    if (inv.error)
      return fallo(
        inv.error.message === "ESTADO_INVALIDO" ? "CORREO_DUPLICADO" : inv.error.message,
        inv.error.details,
        creada,
      );
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const r = await supabaseAdmin.auth.admin.createUser({
        email: correo,
        password: documento,
        email_confirm: true,
      });
      if (r.error)
        return fallo(
          r.error.code === "email_exists" ? "CORREO_DUPLICADO" : "ACCESO_NO_CREADO",
          undefined,
          creada,
        );
    } catch (e) {
      // Queda en el registro del servidor (por ejemplo, la variable de entorno que falta).
      const motivo = e instanceof Error ? e.message : String(e);
      console.error("[crearAcceso]", motivo);
      const sinLlave = motivo.includes("SUPABASE_SERVICE_ROLE_KEY");
      return fallo(sinLlave ? "ACCESO_SIN_LLAVE" : "ACCESO_NO_DISPONIBLE", undefined, creada);
    }
    return { error: null, fichaCreada: creada };
  });
