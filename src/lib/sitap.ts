import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
export type Empleado = Tables<"empleados">;
export type Horario = Tables<"horarios">;
export type Asistencia = Tables<"asistencias">;
export type Solicitud = Tables<"solicitudes">;
export type Novedad = Tables<"novedades">;

export const estadoAsistenciaLabel: Record<string, string> = {
  normal: "Normal",
  atraso: "Atraso",
  incompleto: "Incompleto",
  ausencia_por_verificar: "Ausencia por verificar",
  justificado: "Justificado",
};
export const estadoSolicitudLabel: Record<string, string> = {
  pendiente: "Pendiente",
  aprobado_jefe: "Aprobado por jefe",
  aprobado: "Aprobado (TH)",
  rechazado: "Rechazado",
  cancelado: "Cancelado",
  cumplido: "Cumplido",
  correccion: "Requiere corrección",
};
export const tipoSolicitudLabel: Record<string, string> = {
  vacaciones: "Vacaciones",
  permiso_personal: "Permiso personal",
  permiso_institucional: "Permiso institucional",
};

function unwrap<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

export const useEmpleados = () =>
  useQuery({
    refetchInterval: 60000,
    queryKey: ["empleados"],
    queryFn: async () => {
      const all: Empleado[] = [];
      for (let offset = 0; ; offset += 1000) {
        const page = unwrap(await supabase.from("empleados").select("*").order("nombres").order("id").range(offset, offset + 999));
        all.push(...page);
        if (page.length < 1000) return all;
      }
    },
  });
export const useHorarios = () =>
  useQuery({
    refetchInterval: 60000,
    queryKey: ["horarios"],
    queryFn: async () => unwrap(await supabase.from("horarios").select("*").order("nombre")),
  });
export const useAsistencias = (desde: string, hasta: string) =>
  useQuery({
    refetchInterval: 60000,
    queryKey: ["asistencias", desde, hasta],
    queryFn: async () => {
      const all: Asistencia[] = [];
      for (let offset = 0; ; offset += 1000) {
        const page = unwrap(await supabase.from("asistencias").select("*").gte("fecha",desde).lte("fecha",hasta).order("fecha",{ascending:false}).order("id").range(offset,offset+999));
        all.push(...page);
        if (page.length < 1000) return all;
      }
    },
  });
export const useSolicitudes = (tipo?: string) =>
  useQuery({
    refetchInterval: 60000,
    queryKey: ["solicitudes", tipo ?? "all"],
    queryFn: async () => {
      const all: Solicitud[] = [];
      for (let offset = 0; ; offset += 1000) {
        let q = supabase.from("solicitudes").select("*").order("inicio", { ascending: false }).order("id").range(offset, offset + 999);
        if (tipo) q = q.eq("tipo", tipo);
        const page = unwrap(await q);
        all.push(...page);
        if (page.length < 1000) return all;
      }
    },
  });
export const useNovedades = () =>
  useQuery({
    refetchInterval: 60000,
    queryKey: ["novedades"],
    queryFn: async () => unwrap(await supabase.from("novedades").select("*").order("fecha", { ascending: false })),
  });

export function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

const fechaEcuador = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
export const hoy = () => fechaEcuador(new Date());
export const haceDias = (n: number) => fechaEcuador(new Date(Date.now() - n * 86400000));
export const fmtFecha = (s: string | null) => (s ? new Date(s.length === 10 ? s + "T00:00:00" : s).toLocaleDateString("es-EC") : "—");
export const fmtFechaHora = (s: string | null) => (s ? new Date(s).toLocaleString("es-EC", { dateStyle: "short", timeStyle: "short" }) : "—");
export const hhmm = (t: string | null) => (t ? t.slice(0, 5) : "—");

export function descargar(nombre: string, contenido: string) {
  const blob = new Blob(["\ufeff" + contenido], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
