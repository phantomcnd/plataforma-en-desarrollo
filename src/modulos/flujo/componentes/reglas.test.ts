import { describe, expect, it } from "vitest";
import { errores } from "@/compartido/textos/errores";
import { etiquetaCuenta, motivoNoJefe, puedeSerJefe } from "./reglas";
import type { Persona } from "./TarjetaDepartamento";

const persona = (cambios: Partial<Persona>): Persona => ({
  id: "1",
  codigo: "BCL-001",
  nombres: "Ana Pérez",
  cargo: "Bombero",
  rol: "funcionario",
  cuenta: "activa",
  ...cambios,
});

describe("quién puede ser jefe (la misma regla que exige el servidor, 0062)", () => {
  it("puede: ya ingresó, cuenta activa y es Funcionario o Jefe", () => {
    expect(puedeSerJefe(persona({ rol: "funcionario" }))).toBe(true);
    expect(puedeSerJefe(persona({ rol: "jefe" }))).toBe(true);
  });

  it("no puede: Talento Humano o Administrador", () => {
    expect(puedeSerJefe(persona({ rol: "talento_humano" }))).toBe(false);
    expect(puedeSerJefe(persona({ rol: "administrador" }))).toBe(false);
  });

  it("no puede: sin cuenta, sin ingresar o con la cuenta desactivada", () => {
    expect(puedeSerJefe(persona({ rol: "", cuenta: "sin_cuenta" }))).toBe(false);
    expect(puedeSerJefe(persona({ rol: "", cuenta: "sin_ingresar" }))).toBe(false);
    expect(puedeSerJefe(persona({ cuenta: "inactiva" }))).toBe(false);
  });

  it("cada caso que no puede tiene su propio motivo, con el nombre de la persona", () => {
    const motivos = [
      persona({ rol: "", cuenta: "sin_cuenta" }),
      persona({ rol: "", cuenta: "sin_ingresar" }),
      persona({ cuenta: "inactiva" }),
      persona({ rol: "talento_humano" }),
    ].map(motivoNoJefe);
    expect(new Set(motivos).size).toBe(4);
    for (const m of motivos) expect(m).toContain("Ana Pérez");
    expect(motivoNoJefe(persona({}))).toBe("");
  });

  it("junto al código se dice por qué una persona aún no puede entrar o aprobar", () => {
    expect(etiquetaCuenta(persona({}))).toBe("");
    expect(etiquetaCuenta(persona({ rol: "jefe" }))).toBe("Jefe");
    expect(etiquetaCuenta(persona({ rol: "", cuenta: "sin_ingresar" }))).toBe("Aún no ingresa");
    expect(etiquetaCuenta(persona({ rol: "", cuenta: "sin_cuenta" }))).toBe("Sin cuenta");
  });

  it("el servidor y la pantalla usan los mismos códigos de error, y todos tienen texto", () => {
    for (const codigo of [
      "JEFE_SIN_CUENTA",
      "JEFE_SIN_INGRESO",
      "JEFE_CUENTA_INACTIVA",
      "JEFE_ROL_GESTION",
    ])
      expect(errores[codigo as keyof typeof errores]).toBeTruthy();
  });
});
