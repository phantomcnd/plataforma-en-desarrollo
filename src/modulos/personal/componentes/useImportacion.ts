import { useState } from "react";
import { useAccion } from "@/compartido/datos/consultas";
import { ErrorServidor, llamarRpc } from "@/compartido/datos/rpc";
import {
  descargarErrores,
  descargarPlantilla,
  leerPlantilla,
  mensajeDeError,
  type FilaLeida,
  type TipoPlantilla,
} from "@/compartido/datos/plantillas";
import { ErrorPlantilla } from "@/compartido/utilidades/archivoTabular";
import { errorAmigable } from "@/compartido/utilidades/errores";

export type FilaVista = {
  fila: number;
  nombres?: string | null;
  codigo?: string | null;
  estado: "correcta" | "existente" | "error";
  errores: { campo: string; codigo: string }[];
};
export type Vista = {
  total: number;
  correctas: number;
  existentes?: number;
  con_error: number;
  filas: FilaVista[];
};
export type Resultado = { aplicadas: number; omitidas: number };

const REVISAR = {
  personal: "previsualizar_importacion_personal",
  timbres: "previsualizar_importacion_timbres",
} as const;
const CONFIRMAR = {
  personal: "confirmar_importacion_personal",
  timbres: "confirmar_importacion_timbres",
} as const;

/**
 * El recorrido de una carga: descargar la plantilla, subirla, revisar lo que dice el servidor y guardar.
 */
export function useImportacion(tipo: TipoPlantilla) {
  const [archivo, setArchivo] = useState("");
  const [filas, setFilas] = useState<FilaLeida[]>([]);
  const [vista, setVista] = useState<Vista>();
  const [resultado, setResultado] = useState<Resultado>();
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const confirmar = useAccion(CONFIRMAR[tipo]);

  const reportar = (e: unknown) =>
    setError(e instanceof ErrorPlantilla ? e.message : errorAmigable(e));
  const motivos = (f: FilaVista) =>
    f.errores.map((e) => mensajeDeError(tipo, e, (c) => errorAmigable(new ErrorServidor(c))));

  const bajarPlantilla = async () => {
    setError("");
    try {
      await descargarPlantilla(tipo);
    } catch (e) {
      reportar(e);
    }
  };

  /** Pide al servidor que revise las filas. No guarda nada. */
  const revisar = async (leidas: FilaLeida[]) =>
    llamarRpc<Vista>(REVISAR[tipo], { p_filas: leidas.map((f) => f.valores) });

  /** Lee el archivo (debe ser la plantilla) y pide al servidor que lo revise. No guarda nada. */
  const elegir = async (file: File) => {
    setOcupado(true);
    setError("");
    setResultado(undefined);
    setVista(undefined);
    try {
      const leidas = await leerPlantilla(file, tipo);
      const revisada = await revisar(leidas);
      setArchivo(file.name);
      setFilas(leidas);
      setVista(revisada);
    } catch (e) {
      reportar(e);
    } finally {
      setOcupado(false);
    }
  };

  const guardar = async (sobrescribir: boolean) => {
    setError("");
    try {
      const r = (await confirmar.mutateAsync({
        p_filas: filas.map((f) => f.valores),
        p_archivo: archivo,
        ...(tipo === "personal" ? { p_sobrescribir_existentes: sobrescribir } : {}),
      })) as Resultado;
      setResultado(r);
      setVista(undefined);
      setFilas([]);
    } catch (e) {
      reportar(e);
    }
  };

  const bajarErrores = () =>
    descargarErrores(
      tipo,
      (vista?.filas ?? [])
        .filter((f) => f.estado === "error" && filas[f.fila - 1])
        .map((f) => ({
          valores: filas[f.fila - 1]?.valores ?? {},
          fila: filas[f.fila - 1]?.fila ?? f.fila,
          motivo: motivos(f).join(" "),
        })),
    );

  return {
    archivo,
    filas,
    vista,
    resultado,
    error,
    ocupado: ocupado || confirmar.isPending,
    motivos,
    bajarPlantilla,
    elegir,
    guardar,
    bajarErrores,
  };
}
