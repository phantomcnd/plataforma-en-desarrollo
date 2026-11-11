import { describe, it, expect } from "vitest";
import { calcularIndicadores, minutosJornada, diasCalendario, parseCSV } from "./indicadores";

describe("indicadores", () => {
  it("turno nocturno que cruza la medianoche dura 12 horas", () => {
    expect(minutosJornada("19:00:00", "07:00:00")).toBe(720);
  });
  it("turno de 24 horas", () => {
    expect(minutosJornada("08:00", "08:00")).toBe(1440);
  });
  it("tasa de ausentismo = horas no trabajadas / horas programadas", () => {
    const r = calcularIndicadores([
      { empleado_id: "a", fecha: "2026-01-01", entrada_prog: "08:00", salida_prog: "17:00", min_atraso: 54, min_salida_anticipada: 0, min_no_trabajados: 54, estado: "atraso" },
      { empleado_id: "a", fecha: "2026-01-02", entrada_prog: "08:00", salida_prog: "17:00", min_atraso: 0, min_salida_anticipada: 0, min_no_trabajados: 0, estado: "normal" },
    ]);
    expect(r.tasaAusentismo).toBe(5);
    expect(r.atrasos).toBe(1);
    expect(r.puntualidad).toBe(50);
  });
  it("días de vacaciones inclusive", () => {
    expect(diasCalendario("2026-02-01", "2026-02-10")).toBe(10);
  });
  it("lee CSV con punto y coma", () => {
    expect(parseCSV("codigo;fecha\nBCL-001;2026-01-01")[0]?.["codigo"]).toBe("BCL-001");
  });
});

describe('importación CSV', () => {
  it('preserva comas dentro de observaciones entre comillas', () => expect(parseCSV('codigo,observaciones\nBCL-001,"Cita, revisión"')[0]?.['observaciones']).toBe('Cita, revisión'));
  it('ignora el marcador BOM de Excel', () => expect(parseCSV('\ufeffcodigo;fecha\nBCL-001;2026-01-01')[0]?.['codigo']).toBe('BCL-001'));
});
