import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { ErrorServidor } from "@/compartido/datos/rpc";
import { invalidaciones } from "@/compartido/datos/invalidaciones";
import { crearAcceso } from "./acceso.functions";
type Datos = Record<string, string>;
type Entrada = { empleadoId: string } | { datos: Datos } | { empleadoId: string; datos: Datos };
export type ResultadoAcceso = { error: string | null; fichaCreada: boolean };
/** Da acceso a una persona. Si la ficha se guardó pero el acceso falló, devuelve el error sin lanzarlo. */
export function useCrearAcceso() {
  const qc = useQueryClient();
  const llamar = useServerFn(crearAcceso);
  return async (entrada: Entrada): Promise<ResultadoAcceso> => {
    const r = await llamar({ data: entrada });
    const claves = [...(invalidaciones["guardar_funcionario"] ?? []), "listar_cuentas"];
    await Promise.all(claves.map((k) => qc.invalidateQueries({ queryKey: [k] })));
    if (r.error && !r.fichaCreada) throw new ErrorServidor(r.error, r.detalles);
    return { error: r.error, fichaCreada: r.fichaCreada };
  };
}
