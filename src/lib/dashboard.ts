import { calcularIndicadores } from './indicadores';
import type { Asistencia, Empleado, Solicitud, Novedad } from './sitap';
export function fechaLocal(value: string | Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
}
export function intersecta(inicio: string, fin: string, desde: string, hasta: string) { return fechaLocal(inicio) <= hasta && fechaLocal(fin) >= desde; }
export function resumenDashboard(rows: Asistencia[], empleados: Empleado[], solicitudes: Solicitud[], novedades: Novedad[], desde: string, hasta: string, departamento = '', tipo = '', ahora = new Date()) {
  const emps = empleados.filter(e => (!departamento || e.departamento === departamento) && (!tipo || e.tipo_personal === tipo));
  const ids = new Set(emps.map(e => e.id));
  const asistencias = rows.filter(r => ids.has(r.empleado_id) && r.fecha >= desde && r.fecha <= hasta);
  const sols = solicitudes.filter(s => ids.has(s.empleado_id) && intersecta(s.inicio, s.fin, desde, hasta));
  const nov = novedades.filter(n => ids.has(n.empleado_id) && n.fecha >= desde && n.fecha <= hasta);
  const ind = calcularIndicadores(asistencias);
  const aprobadas = sols.filter(s => ['aprobado', 'cumplido'].includes(s.estado));
  return { emps, asistencias, sols, nov, ind,
    horasTrabajadas: Math.round(Math.max(0, ind.horasProgramadas - ind.horasNoTrabajadas) * 10) / 10,
    pendientes: sols.filter(s => ['pendiente', 'aprobado_jefe', 'correccion'].includes(s.estado)),
    permisos: aprobadas.filter(s => s.tipo !== 'vacaciones').length,
    vacaciones: aprobadas.filter(s => s.tipo === 'vacaciones').length,
    enVacaciones: aprobadas.filter(s => s.tipo === 'vacaciones' && new Date(s.inicio) <= ahora && new Date(s.fin) >= ahora).length,
  };
}
