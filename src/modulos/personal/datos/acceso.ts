import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ErrorServidor } from "@/compartido/datos/rpc";
import { invalidaciones } from "@/compartido/datos/invalidaciones";
import { textos } from "@/compartido/textos/textos";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { crearAcceso } from "./acceso.functions";
type Datos = Record<string, string>;
type Entrada = { empleadoId: string } | { datos: Datos } | { empleadoId: string; datos: Datos };
export type ResultadoAcceso = { error: string | null; fichaGuardada: boolean };
/**
 * Guarda la ficha (si viene `datos`) y da acceso a la persona. Solo lanza el error si la FICHA no se guardó;
 * si la ficha quedó guardada y lo que falló fue la cuenta, lo devuelve para avisarlo sin dejar el formulario
 * abierto (antes se mostraba «error» aunque los cambios ya estaban guardados).
 */
export function useCrearAcceso() {
  const qc = useQueryClient();
  const llamar = useServerFn(crearAcceso);
  return async (entrada: Entrada): Promise<ResultadoAcceso> => {
    const r = await llamar({ data: entrada });
    const claves = [...(invalidaciones["guardar_funcionario"] ?? []), "listar_cuentas"];
    await Promise.all(claves.map((k) => qc.invalidateQueries({ queryKey: [k] })));
    if (r.error && !r.fichaGuardada) throw new ErrorServidor(r.error, r.detalles);
    return { error: r.error, fichaGuardada: r.fichaGuardada };
  };
}
/** Aviso único de «ficha guardada»: con acceso listo, o con lo que faltó para el acceso. */
export function avisarAcceso(nombre: string, r: ResultadoAcceso) {
  if (r.error)
    toast.warning(
      interpolar(textos.hecho.fichaSinAcceso, {
        nombre,
        motivo: errorAmigable(new ErrorServidor(r.error)),
      }),
    );
  else toast.success(interpolar(textos.hecho.personaConAcceso, { nombre }));
}
