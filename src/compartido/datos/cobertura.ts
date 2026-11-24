import { useQuery } from "@tanstack/react-query";
import { llamarRpc } from "./rpc";
import { useResumen } from "./consultas";

export type Cobertura = {
  evaluados: number;
  sin_horario: number;
  no_marcan: number;
  /** En vivo: personas con la jornada de hoy empezada que todavía no marcan el ingreso. */
  sin_ingreso: number;
  sin_ingreso_nombres: string[];
};

/**
 * Cobertura de la asistencia (a quién se evalúa) y quién no ha marcado su ingreso ahora. Se lee al abrir la pantalla y cada vez que
 * se vuelve a la ventana: el sondeo en segundo plano es solo de los avisos (regla de arquitectura).
 */
export function useCobertura(departamento?: string) {
  const rol = useResumen().data?.rol;
  return useQuery({
    queryKey: ["cobertura_asistencia", departamento ?? ""],
    queryFn: () =>
      llamarRpc<Cobertura>(
        "cobertura_asistencia",
        departamento ? { p_departamento_id: departamento } : {},
      ),
    enabled: Boolean(rol) && rol !== "funcionario",
    retry: false,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });
}
