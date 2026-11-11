import { describe, expect, it } from "vitest";
import { detectarCabecera, lotePersonal, mapearCabeceras, prepararPersonal, type HojaPersonal } from "./importar-personal";
import type { Empleado } from "./sitap";

const empleado: Empleado = { id: "00000000-0000-4000-8000-000000000001", codigo: "001", nombres: "Colaborador existente", identificacion: "0500123456", cargo: "Analista", departamento: "TH", tipo_personal: "administrativo", fecha_ingreso: "2024-01-01", horario_id: null, correo: "persona@example.org", jefe_inmediato: "Jefe", regimen: "LOSEP", estado: "activo", saldo_vacaciones: 14, usuario_id: "00000000-0000-4000-8000-000000000002", created_at: null, updated_at: null };
const validar = (filas: string[][], existentes: Empleado[] = [], formulas: string[] = []) => { const hoja: HojaPersonal = { nombre: "Personal", filas, formulas }; return prepararPersonal(hoja, 0, mapearCabeceras(filas[0] ?? []), existentes, [], true); };
const cabecera = ["codigo", "nombres", "identificacion", "cargo", "departamento", "fecha_ingreso"];
const nuevo = ["002", "Colaborador nuevo", "0500000002", "Bombero", "Operaciones", "01/06/2024"];

describe("Carga masiva sin pérdida de datos", () => {
  it("acepta datos laborales reales y conserva ceros iniciales", () => {
    const [r] = validar([cabecera, nuevo]);
    expect(r?.errores).toEqual([]); expect(r?.datos.identificacion).toBe("0500000002"); expect(r?.datos.fecha_ingreso).toBe("2024-06-01");
  });
  it("actualiza por código preservando UUID, cuenta y campos vacíos", () => {
    const filas = validar([["codigo", "cargo", "correo", "saldo_vacaciones"], ["001", "Coordinador", "", ""]], [empleado]);
    expect(filas[0]?.errores).toEqual([]);
    const [lote] = lotePersonal(filas);
    expect(lote?.id).toBe(empleado.id); expect(lote?.datos).toEqual({ codigo: "001", cargo: "Coordinador" });
    expect(lote?.anterior?.usuario_id).toBe(empleado.usuario_id); expect(lote?.anterior?.saldo_vacaciones).toBe(14);
  });
  it("reconoce al existente por identificación", () => { const [r] = validar([["identificacion", "estado"], ["0500123456", "inactivo"]], [empleado]); expect(r?.id).toBe(empleado.id); expect(r?.datos.estado).toBe("inactivo"); });
  it("bloquea duplicados de archivo y todo el lote", () => { const r = validar([cabecera, nuevo, nuevo]); expect(r.every(f => f.errores.some(e => e.includes("Duplicado")))).toBe(true); expect(() => lotePersonal(r)).toThrow(); });
  it("no fusiona código e identificación de distintas personas", () => { const otro = { ...empleado, id: "otro", codigo: "002", identificacion: "0500000002" }; const [r] = validar([["codigo", "identificacion"], ["001", "0500000002"]], [empleado, otro]); expect(r?.errores.some(e => e.includes("diferentes"))).toBe(true); });
  it("detecta campos obligatorios ausentes", () => { const [r] = validar([["nombres"], ["Nombre"]]); expect(r?.errores.some(e => e.includes("Identificación"))).toBe(true); expect(r?.errores.some(e => e.includes("Cargo"))).toBe(true); });
  it("rechaza fechas inexistentes y correos inválidos", () => { const [r] = validar([[...cabecera, "correo"], [...nuevo.slice(0, 5), "31/02/2026", "no-es-correo"]]); expect(r?.errores.some(e => e.includes("Fecha"))).toBe(true); expect(r?.errores.some(e => e.includes("Correo"))).toBe(true); });
  it("no utiliza fórmulas como saldos validados", () => { const [r] = validar([[...cabecera, "saldo_vacaciones"], [...nuevo, "20"]], [], ["1:6"]); expect(r?.errores.some(e => e.includes("fórmula"))).toBe(true); });
  it("rechaza horarios desconocidos", () => { const [r] = validar([[...cabecera, "horario_id"], [...nuevo, "Inexistente"]]); expect(r?.errores.some(e => e.includes("Horario"))).toBe(true); });
  it("detecta cabeceras en hojas con títulos superiores", () => { expect(detectarCabecera([["Título"], [], ["CÉDULA", "APELLIDOS Y NOMBRES", "FECHA INGRESO"]])).toBe(2); });
  it("no vuelve a guardar filas sin cambios", () => { expect(lotePersonal(validar([["codigo"], ["001"]], [empleado]))).toEqual([]); });
  it("no acepta más de 2000 filas", () => { expect(() => validar([cabecera, ...Array.from({ length: 2001 }, () => nuevo)])).toThrow("2.000"); });
});