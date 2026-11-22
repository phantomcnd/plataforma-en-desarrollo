import { useEffect, useState } from "react";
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
import { textos } from "@/compartido/textos/textos";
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
  saldos: "previsualizar_importacion_saldos",
} as const;
const CONFIRMAR = {
  personal: "confirmar_importacion_personal",
  timbres: "confirmar_importacion_timbres",
  saldos: "confirmar_importacion_saldos",
} as const;

/**
 * El recorrido de una carga: descargar la plantilla, subirla, revisar lo que dice el servidor y guardar.
 * En la carga de saldos, `fechaSaldo` es la fecha «Saldo al día»; si cambia, se vuelve a revisar el archivo.
 */
export function useImportacion(tipo: TipoPlantilla, fechaSaldo = "") {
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
    llamarRpc<Vista>(REVISAR[tipo], {
      p_filas: leidas.map((f) => f.valores),
      ...(tipo === "saldos" ? { p_fecha_corte: fechaSaldo } : {}),
    });

  /** Lee el archivo (debe ser la plantilla) y pide al servidor que lo revise. No guarda nada. */
  const elegir = async (file: File) => {
    setOcupado(true);
    setError("");
    setResultado(undefined);
    setVista(undefined);
    try {
      let leidas = await leerPlantilla(file, tipo);
      // En la plantilla de saldos viene todo el personal: las filas sin días escritos se ignoran.
      if (tipo === "saldos") leidas = leidas.filter((f) => f.valores["dias"]?.trim());
      if (!leidas.length) throw new ErrorPlantilla(textos.importacion.sinDias);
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

  // Si cambia la fecha del saldo, el archivo ya leído se vuelve a revisar con la fecha nueva.
  useEffect(() => {
    if (tipo !== "saldos" || !filas.length || !fechaSaldo) return;
    setOcupado(true);
    revisar(filas)
      .then(setVista)
      .catch(reportar)
      .finally(() => setOcupado(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fechaSaldo]);

  const guardar = async (sobrescribir: boolean) => {
    setError("");
    try {
      const r = (await confirmar.mutateAsync({
        p_filas: filas.map((f) => f.valores),
        p_archivo: archivo,
        ...(tipo === "personal" ? { p_sobrescribir_existentes: sobrescribir } : {}),
        ...(tipo === "saldos" ? { p_fecha_corte: fechaSaldo } : {}),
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
