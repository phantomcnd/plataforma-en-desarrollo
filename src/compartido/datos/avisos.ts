import { useQuery, useQueryClient } from "@tanstack/react-query";
import { llamarRpc, type Fila } from "./rpc";
export type Avisos = { no_leidos: number; por_aprobar: number; avisos: Fila[] };
export function useAvisos() {
  return useQuery({
    queryKey: ["avisos_pendientes"],
    queryFn: () => llamarRpc<Avisos>("avisos_pendientes"),
    refetchInterval: () => (document.hidden ? false : 60000),
  });
}
export function useGenerarAlertas(enabled: boolean) {
  const cliente = useQueryClient();
  return useQuery({
    queryKey: ["generar_alertas"],
    enabled,
    queryFn: async () => {
      const r = await llamarRpc("generar_alertas");
      await cliente.invalidateQueries({ queryKey: ["avisos_pendientes"] });
      return r;
    },
    retry: false,
    refetchOnWindowFocus: false,
  });
}
