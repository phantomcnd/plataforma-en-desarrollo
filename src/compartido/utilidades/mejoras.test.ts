import { describe, expect, it } from "vitest";
import { camposPersona } from "./campoPersona";
import { presentarHistorial } from "./historial";
import { grupos, secciones } from "./permisos";
import { bloqueada } from "./solicitud";

describe("historial sin términos de base de datos", () => {
  it("traduce la acción y la tabla", () => {
    const f = presentarHistorial({ accion: "UPDATE", tabla: "empleados", motivo: null });
    expect(f["accion"]).toBe("Se actualizó la ficha");
    expect(f["motivo"]).toBe("Sin motivo");
  });
  it("no deja pasar INSERT ni nombres de tabla desconocidos", () => {
    const f = presentarHistorial({ accion: "INSERT", tabla: "otra_tabla", motivo: "Alta" });
    expect(f["accion"]).toBe("Se creó un dato");
    expect(f["motivo"]).toBe("Alta");
  });
});

describe("campo «Funcionario»", () => {
  const opciones = [{ valor: "a", titulo: "Ana" }];
  it("queda fijo en la propia persona mientras no se marque la casilla", () => {
    const [casilla, persona] = camposPersona("yo", opciones);
    expect(casilla?.tipo).toBe("casilla");
    expect(persona?.dinamico?.({})).toMatchObject({ soloLectura: true, valorFijo: "yo" });
    expect(persona?.dinamico?.({ otra_persona: "1" })).toEqual({});
  });
  it("sin ficha propia siempre se elige a la persona", () => {
    const campos = camposPersona(undefined, opciones);
    expect(campos).toHaveLength(1);
    expect(campos[0]?.dinamico).toBeUndefined();
  });
});

describe("menú por categorías", () => {
  it("cada sección con categoría usa una categoría que existe", () => {
    for (const s of secciones) if (s.grupo) expect(grupos).toContain(s.grupo);
  });
  it("solo «Inicio» queda suelto", () => {
    expect(secciones.filter((s) => !s.grupo).map((s) => s.ruta)).toEqual(["/panel"]);
  });
});

describe("historial con los datos que cambiaron", () => {
  it("lista solo los datos con nombre a la vista", () => {
    const f = presentarHistorial({
      accion: "UPDATE",
      tabla: "empleados",
      campos: ["cargo", "updated_at", "departamento_id", "cargo"],
    });
    expect(f["accion"]).toBe("Se actualizó la ficha: Cargo, Departamento");
  });
});

describe("bloqueo por saldo", () => {
  it("bloquea sin saldo calculado o pidiendo de más, y no cuando todo está bien", () => {
    expect(bloqueada({ disponible: null, dias_descuento: 3 })).toBe(true);
    expect(bloqueada({ disponible: 2, dias_descuento: 3, saldo_posterior: -1 })).toBe(true);
    expect(bloqueada({ disponible: 5, dias_descuento: 3, saldo_posterior: 2 })).toBe(false);
    expect(bloqueada({ disponible: null, dias_descuento: 0 })).toBe(false);
    expect(bloqueada(undefined)).toBe(false);
  });
  it("bloquea si la vista previa ya trae un aviso del servidor o un cruce", () => {
    expect(bloqueada({ error: "SALDO_NO_CONFIGURADO" })).toBe(true);
    expect(bloqueada({ disponible: 5, dias_descuento: 0, cruce: { numero: "SOL-00001" } })).toBe(
      true,
    );
  });
});
