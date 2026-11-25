import { textos } from "@/compartido/textos/textos";
import { interpolar } from "@/compartido/utilidades/plantilla";

const t = textos.asistencia.marcar;

/** Una marca de hoy. `estado` lo calcula el servidor con el horario de la persona (sin tolerancia). */
export type Marca = {
  tipo: string;
  hora: string | null;
  programada: string | null;
  minutos: number | null;
  estado:
    "a_tiempo" | "tarde" | "temprano" | "despues_de_horario" | "registrada" | "sin_marca" | null;
};
export type Hoy = {
  marcas: Marca[];
  siguiente: string | null;
  desde: string | null;
  /** Hora del servidor SITAP, no el reloj del dispositivo. */
  ahora?: string;
  bloqueo?:
    | "DIA_SIN_JORNADA"
    | "HORARIO_ALMUERZO_INCOMPLETO"
    | "HORARIO_SEMANAL_INCOMPLETO"
    | "HORARIO_NO_VIGENTE"
    | "HORARIO_NOCTURNO_NO_SOPORTADO"
    | null;
  aviso_almuerzo?: boolean;
};

// Las cuatro marcas del día, como en el panel de Latacunga: mañana ingreso; tarde salida e ingreso; final salida.
export const momentos: Record<string, { momento: string; que: string; entra: boolean }> = {
  entrada: { momento: t.manana, que: t.ingreso, entra: true },
  salida_almuerzo: { momento: t.tarde, que: t.salida, entra: false },
  regreso_almuerzo: { momento: t.tarde, que: t.ingreso, entra: true },
  salida: { momento: t.final, que: t.salida, entra: false },
};
/** Qué pasó con la marca, en palabras («Atraso de 12 min»); vacío si no hay nada que decir. */
export function detalle(m: Marca): string {
  const n = String(m.minutos ?? 0);
  if (m.estado === "tarde")
    return interpolar(m.tipo === "regreso_almuerzo" ? t.almuerzoLargo : t.atrasoMin, { n });
  if (m.estado === "despues_de_horario") return t.despuesDeHora;
  if (m.estado === "temprano") return interpolar(t.temprano, { n });
  if (m.estado === "a_tiempo") return t.aTiempo;
  return m.estado === "registrada" ? t.registrada : "";
}
