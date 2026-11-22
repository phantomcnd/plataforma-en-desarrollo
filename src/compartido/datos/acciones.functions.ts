import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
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
  "marcar_timbre",
  "anular_timbre",
  "registrar_ajuste_saldo",
  "dar_baja_funcionario",
  "reactivar_funcionario",
  "asignar_rol",
  "vincular_cuenta_ficha",
  "confirmar_importacion_personal",
  "confirmar_importacion_timbres",
  "confirmar_importacion_saldos",
  "marcar_aviso_leido",
] as const satisfies readonly Nombre[];
// Una sola petición no puede traer más de 5.000 filas de Excel ni un texto desmedido.
const entrada = z
  .object({
    nombre: z.enum(permitidas),
    args: z.record(z.string(), z.unknown()),
  })
  .strict()
  .refine((d) => JSON.stringify(d.args).length <= 4_000_000);
export const ejecutarAccion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input) => entrada.parse(input) as { nombre: Nombre; args: Record<string, unknown> },
  )
  .handler(async ({ data, context }) => {
    const respuesta = await context.supabase.rpc(data.nombre, data.args as never);
    return {
      error: respuesta.error?.message ?? null,
      detalles: respuesta.error?.details,
      data: respuesta.data,
    };
  });
