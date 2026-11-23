import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
/**
 * Talento Humano da acceso a una persona: deja la invitación (rol Funcionario, ligada a la ficha)
 * y crea la cuenta con el correo de la ficha y el documento como contraseña inicial.
 * La contraseña se envía ya cifrada (bcrypt, `password_hash`): así el documento se acepta siempre,
 * aunque sea corto o aparezca en listas de contraseñas filtradas (decisión del dueño, 22/11/2026).
 * En el primer ingreso la base activa la cuenta con esa invitación (`activar_cuenta`); hasta entonces la ficha
 * todavía no tiene `usuario_id`.
 * Con `datos` guarda primero la ficha (nueva, o la de `empleadoId` si se edita); solo con `empleadoId` da acceso a una ficha que ya existe.
 *
 * Es idempotente (corrección de raíz, 23/11/2026): si la cuenta ya se había creado y la persona todavía no ingresó
 * (por ejemplo, se vuelve a editar su ficha), no es un error: se deja su contraseña inicial igual al documento actual.
 * `fichaGuardada` dice si la ficha quedó guardada en esta llamada, aunque el acceso haya fallado: así la pantalla
 * no muestra «error» cuando lo único que faltó fue la cuenta.
 */
const entrada = z
  .object({
    empleadoId: z.string().uuid().optional(),
    datos: z.record(z.string(), z.string()).optional(),
  })
  .strict()
  .refine((d) => d.empleadoId || d.datos);
type Respuesta = { error: string | null; detalles?: string | undefined; fichaGuardada: boolean };
const fallo = (error: string, detalles?: string, fichaGuardada = false): Respuesta => ({
  error,
  detalles,
  fichaGuardada,
});
/** Traduce el motivo por el que Supabase rechazó crear la cuenta a un código de error de SITAP. */
function motivoDeCuenta(codigo: string | undefined): string {
  if (codigo === "email_exists") return "CORREO_DUPLICADO";
  if (codigo === "email_address_invalid" || codigo === "validation_failed")
    return "ACCESO_CORREO_INVALIDO";
  return "ACCESO_NO_CREADO";
}
export const crearAcceso = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => entrada.parse(input))
  .handler(async ({ data, context }): Promise<Respuesta> => {
    const { supabase } = context;
    let empleadoId = data.empleadoId;
    if (data.datos) {
      const args = { p_datos: data.datos, ...(empleadoId ? { p_empleado_id: empleadoId } : {}) };
      const g = await supabase.rpc("guardar_funcionario", args as never);
      const id = (g.data as { id?: string } | null)?.id;
      if (g.error || !id) return fallo(g.error?.message ?? "ERROR_DESCONOCIDO", g.error?.details);
      empleadoId = id;
    }
    if (!empleadoId) return fallo("ERROR_DESCONOCIDO");
    const guardada = Boolean(data.datos);
    const f = await supabase.rpc("ficha_personal", { p_empleado_id: empleadoId });
    const ficha = (f.data ?? {}) as Record<string, unknown>;
    if (f.error) return fallo(f.error.message, f.error.details, guardada);
    const correo = String(ficha["correo"] ?? "")
      .trim()
      .toLowerCase();
    const documento = String(ficha["documento"] ?? "").trim();
    // Ya ingresó alguna vez: su acceso existe y no hay nada que hacer.
    if (ficha["usuario_id"]) return { error: null, fichaGuardada: guardada };
    if (!correo || !documento) return fallo("CAMPO_REQUERIDO", undefined, guardada);
    const inv = await supabase.rpc("invitar_cuenta", {
      p_correo: correo,
      p_rol: "funcionario",
      p_empleado_id: empleadoId,
    });
    if (inv.error)
      return fallo(
        inv.error.message === "ESTADO_INVALIDO" ? "CORREO_DUPLICADO" : inv.error.message,
        inv.error.details,
        guardada,
      );
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { default: bcrypt } = await import("bcryptjs");
      const clave = await bcrypt.hash(documento, 10);
      const r = await supabaseAdmin.auth.admin.createUser({
        email: correo,
        password_hash: clave,
        email_confirm: true,
      });
      if (r.error?.code === "email_exists") {
        // La cuenta con ese correo ya existe. Si NUNCA se usó, es la que se le creó antes a esta ficha (la invitación
        // de arriba quedó ligada a ella): su contraseña inicial vuelve a ser el documento actual. Si ya se usó, es la
        // cuenta de otra persona (por ejemplo, una de Google sin ficha): no es de esta ficha.
        const lista = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const cuenta = lista.data?.users.find((u) => u.email?.toLowerCase() === correo);
        if (!cuenta) return fallo("ACCESO_NO_CREADO", undefined, guardada);
        if (cuenta.last_sign_in_at) return fallo("CORREO_DUPLICADO", undefined, guardada);
        const u = await supabaseAdmin.auth.admin.updateUserById(cuenta.id, {
          password_hash: clave,
        });
        if (u.error) {
          console.error("[crearAcceso]", u.error.code, u.error.message);
          return fallo("ACCESO_NO_CREADO", undefined, guardada);
        }
        return { error: null, fichaGuardada: guardada };
      }
      if (r.error) {
        console.error("[crearAcceso]", r.error.code, r.error.message);
        return fallo(motivoDeCuenta(r.error.code), undefined, guardada);
      }
    } catch (e) {
      // Queda en el registro del servidor (por ejemplo, la variable de entorno que falta).
      const motivo = e instanceof Error ? e.message : String(e);
      console.error("[crearAcceso]", motivo);
      const sinLlave = motivo.includes("SUPABASE_SERVICE_ROLE_KEY");
      return fallo(sinLlave ? "ACCESO_SIN_LLAVE" : "ACCESO_NO_DISPONIBLE", undefined, guardada);
    }
    return { error: null, fichaGuardada: guardada };
  });
