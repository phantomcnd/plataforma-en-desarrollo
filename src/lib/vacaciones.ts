import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from './sitap';
export type PlanVacaciones = Tables<'planificacion_vacaciones'>;
type Cargo = { empleado_id: string; tipo: string; estado: string; dias: number; minutos: number; con_cargo_vacaciones: boolean; saldo_descontado: boolean; anticipo_vacaciones?: boolean };
export function saldoDisponible(saldo: number | null, empleado: string, solicitudes: Cargo[]) {
  const reservado = solicitudes.filter(s => s.empleado_id === empleado && ['pendiente','correccion','aprobado_jefe'].includes(s.estado) && !s.saldo_descontado && !s.anticipo_vacaciones && (s.tipo === 'vacaciones' || s.con_cargo_vacaciones)).reduce((a,s) => a + (s.tipo === 'vacaciones' ? Number(s.dias) : Math.round(s.minutos / 480 * 10) / 10), 0);
  return { reservado, disponible: saldo == null ? null : Math.max(0, Math.round((Number(saldo) - reservado) * 10) / 10) };
}
export function excedeSaldo(dias: number, disponible: number | null, anticipo: boolean) {
  return !anticipo && (disponible == null || dias > disponible);
}
export function estadoPlan(plan: Pick<PlanVacaciones,'id'|'inicio'|'fin'|'estado'>, solicitudes: { planificacion_id?: string | null; estado: string }[], hoy: string) {
  if (plan.estado === 'cancelado') return 'Cancelado';
  const s = solicitudes.find(s => s.planificacion_id === plan.id && !['rechazado','cancelado'].includes(s.estado));
  if (s?.estado === 'cumplido') return 'Cumplido';
  if (s?.estado === 'aprobado') return hoy > plan.fin ? 'Pendiente de confirmar cumplimiento' : hoy >= plan.inicio ? 'En vacaciones' : 'Aprobado';
  if (hoy > plan.fin) return 'Plan vencido sin aprobación';
  if (hoy >= plan.inicio) return 'Debe iniciar vacaciones';
  const faltan = (Date.parse(plan.inicio+'T00:00:00Z') - Date.parse(hoy+'T00:00:00Z')) / 86400000;
  if (faltan <= 7) return s ? 'Próximo inicio: aprobación pendiente' : 'Próximo inicio: falta solicitud';
  return s ? 'Solicitud en trámite' : 'Programado';
}
export const esAlertaPlan = (estado: string) => ['Pendiente de confirmar cumplimiento','Plan vencido sin aprobación','Debe iniciar vacaciones','Próximo inicio: aprobación pendiente','Próximo inicio: falta solicitud'].includes(estado);
export const usePlanesVacaciones = () => useQuery({ queryKey: ['planificacion_vacaciones'], refetchInterval: 60000, queryFn: async () => {
  const all: PlanVacaciones[] = [];
  for (let offset=0;;offset+=1000) {
    const { data,error } = await supabase.from('planificacion_vacaciones').select('*').order('inicio').order('id').range(offset,offset+999);
    if (error) throw error;
    all.push(...data);
    if (data.length<1000) return all;
  }
}});