import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
type Nombre = keyof Database["public"]["Functions"];
const permitidas = [
  "crear_solicitud",
  "aprobar_solicitud",
  "rechazar_solicitud",
  "anular_solicitud",
  "guardar_funcionario",
  "guardar_catalogo",
  "guardar_planificacion",
  "registrar_novedad",
  "registrar_timbre_manual",
  "anular_timbre",
  "registrar_ajuste_saldo",
  "dar_baja_funcionario",
  "reactivar_funcionario",
  "asignar_rol",
  "vincular_cuenta_ficha",
  "confirmar_importacion_personal",
  "confirmar_importacion_timbres",
  "marcar_aviso_leido",
];
export const ejecutarAccion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { nombre: Nombre; args: Record<string, unknown> }) => input)
  .handler(async ({ data, context }) => {
    if (!permitidas.includes(data.nombre)) return { error: "SIN_PERMISO", data: null };
    const respuesta = await context.supabase.rpc(data.nombre, data.args as never);
    return {
      error: respuesta.error?.message ?? null,
      detalles: respuesta.error?.details,
      data: respuesta.data,
    };
  });
