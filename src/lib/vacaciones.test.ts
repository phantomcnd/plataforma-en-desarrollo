import { describe, expect, it } from 'vitest';
import { excedeSaldo, saldoDisponible, estadoPlan } from './vacaciones';
describe('Reglas de vacaciones', () => {
  it('no permite solicitudes ordinarias superiores al saldo disponible', () => {
    expect(excedeSaldo(11,10,false)).toBe(true);
    expect(excedeSaldo(10,10,false)).toBe(false);
    expect(excedeSaldo(1,null,false)).toBe(true);
  });
  it('permite tramitar anticipos como excepción al saldo', () => {
    expect(excedeSaldo(11,10,true)).toBe(false);
  });
  it('reserva días pendientes sin volver a descontar los aprobados', () => {
    const s = { empleado_id:'e',tipo:'vacaciones',estado:'pendiente',dias:4,minutos:0,con_cargo_vacaciones:false,saldo_descontado:false };
    expect(saldoDisponible(10,'e',[s,{...s,estado:'aprobado',saldo_descontado:true},{...s,anticipo_vacaciones:true}])).toEqual({ reservado:4,disponible:6 });
  });
  it('alerta cuando debe cumplirse la planificación', () => {
    const p = { id:'p',inicio:'2026-11-11',fin:'2026-11-15',estado:'programado' };
    expect(estadoPlan(p,[],'2026-11-11')).toBe('Debe iniciar vacaciones');
    expect(estadoPlan(p,[],'2026-11-16')).toBe('Plan vencido sin aprobación');
    expect(estadoPlan(p,[{planificacion_id:'p',estado:'aprobado'}],'2026-11-16')).toBe('Pendiente de confirmar cumplimiento');
    expect(estadoPlan(p,[{planificacion_id:'p',estado:'cumplido'}],'2026-11-16')).toBe('Cumplido');
  });
});