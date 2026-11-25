import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { llamarRpc, ErrorServidor, type NombreRpc } from "./rpc";
import { ejecutarAccion } from "./acciones.functions";
import { invalidaciones } from "./invalidaciones";
export type Resumen = {
  rol: "administrador" | "talento_humano" | "jefe" | "funcionario";
  funcionario_id: string | null;
  nombre: string;
  tipo_personal: string | null;
  cargo: string | null;
  departamento: string | null;
  puede_aprobar_jefes: boolean;
  personal_activo: number;
  pendientes: number;
  estado_cuenta: string;
};
export function useConsulta<T>(
  nombre: NombreRpc,
  args: Record<string, unknown> = {},
  enabled = true,
) {
  return useQuery({
    queryKey: [nombre, args],
    queryFn: () => llamarRpc<T>(nombre, args),
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
export const useResumen = () => useConsulta<Resumen>("mi_resumen");
export function useAccion(nombre: NombreRpc) {
  const qc = useQueryClient();
  const ejecutar = useServerFn(ejecutarAccion);
  return useMutation({
    mutationFn: async (args: Record<string, unknown>) => {
      const r = await ejecutar({ data: { nombre, args } });
      if (r.error) throw new ErrorServidor(r.error, "detalles" in r ? r.detalles : undefined);
      return r.data;
    },
    onSuccess: async () => {
      await Promise.all(
        (invalidaciones[nombre] ?? []).map((clave) => qc.invalidateQueries({ queryKey: [clave] })),
      );
    },
  });
}
