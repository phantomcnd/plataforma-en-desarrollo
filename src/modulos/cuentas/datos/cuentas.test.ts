import { describe, expect, it } from "vitest";
import {
  aCuenta,
  contarPorRol,
  fichasParaVincular,
  filtrar,
  puedeCambiarRol,
  puedeDesvincular,
  puedeVincular,
  ROLES_ASIGNABLES,
  sinFicha,
  type Cuenta,
} from "./cuentas";

const cuenta = (c: Partial<Cuenta>): Cuenta => ({
  id: "1",
  userId: "u1",
  correo: "ana@correo.test",
  rol: "funcionario",
  empleadoId: "e1",
  ficha: "Ana Pérez",
  fichaCodigo: "BCL-001",
  estado: "activa",
  existente: false,
  ...c,
});

describe("Cuentas y roles", () => {
  it("el rol Jefe no se da aquí: solo se nombra jefe en «Flujo de aprobación»", () => {
    expect(ROLES_ASIGNABLES).not.toContain("jefe");
    expect(ROLES_ASIGNABLES).toEqual(["funcionario", "talento_humano", "administrador"]);
  });

  it("lee la fila que manda el servidor", () => {
    const c = aCuenta({
      id: "7",
      user_id: null,
      correo: "x@y.test",
      rol: "funcionario",
      empleado_id: null,
      ficha: "Luis Mora",
      ficha_codigo: "BCL-002",
      estado: "sin_ingresar",
      existente: false,
    });
    expect(c).toMatchObject({
      userId: null,
      empleadoId: null,
      ficha: "Luis Mora",
      estado: "sin_ingresar",
    });
  });

  it("una cuenta que ingresó y no tiene ficha no puede usar el sistema, salvo el Administrador", () => {
    expect(sinFicha(cuenta({ empleadoId: null, rol: "talento_humano" }))).toBe(true);
    expect(sinFicha(cuenta({ empleadoId: null, rol: "administrador" }))).toBe(false);
    expect(sinFicha(cuenta({}))).toBe(false);
    // No se cuenta lo que aún no ingresó ni lo que está desactivado: no es lo que hay que arreglar.
    expect(sinFicha(cuenta({ empleadoId: null, userId: null, estado: "sin_ingresar" }))).toBe(
      false,
    );
    expect(sinFicha(cuenta({ empleadoId: null, estado: "inactiva" }))).toBe(false);
  });

  it("qué se puede hacer con cada cuenta", () => {
    const pendiente = cuenta({ userId: null, empleadoId: null, estado: "sin_ingresar" });
    expect(puedeCambiarRol(pendiente)).toBe(false);
    expect(puedeVincular(pendiente)).toBe(false);
    expect(puedeCambiarRol(cuenta({}))).toBe(true);
    expect(puedeVincular(cuenta({ empleadoId: null }))).toBe(true);
    expect(puedeVincular(cuenta({}))).toBe(false);
    expect(puedeDesvincular(cuenta({}))).toBe(true);
    expect(puedeCambiarRol(cuenta({ estado: "fallida" }))).toBe(false);
  });

  it("cuenta cuántas hay de cada rol", () => {
    const lista = [
      cuenta({ rol: "talento_humano" }),
      cuenta({ rol: "talento_humano" }),
      cuenta({ rol: "jefe" }),
      cuenta({ rol: "funcionario" }),
    ];
    expect(contarPorRol(lista)).toEqual({
      administrador: 0,
      talento_humano: 2,
      jefe: 1,
      funcionario: 1,
    });
  });

  it("filtra por rol, por «sin ficha» y por lo que se escribe (sin importar tildes ni mayúsculas)", () => {
    const lista = [
      cuenta({
        id: "1",
        rol: "talento_humano",
        empleadoId: null,
        ficha: null,
        fichaCodigo: null,
        correo: "th@gmail.test",
      }),
      cuenta({ id: "2", rol: "funcionario", ficha: "José Pérez", fichaCodigo: "BCL-010" }),
      cuenta({ id: "3", rol: "funcionario", ficha: "Ana Mora", fichaCodigo: "BCL-011" }),
    ];
    expect(filtrar(lista, "todas", "").length).toBe(3);
    expect(filtrar(lista, "funcionario", "").map((c) => c.id)).toEqual(["2", "3"]);
    expect(filtrar(lista, "sin_ficha", "").map((c) => c.id)).toEqual(["1"]);
    expect(filtrar(lista, "todas", "jose").map((c) => c.id)).toEqual(["2"]);
    expect(filtrar(lista, "todas", "BCL-011").map((c) => c.id)).toEqual(["3"]);
    expect(filtrar(lista, "todas", "gmail").map((c) => c.id)).toEqual(["1"]);
    expect(filtrar(lista, "funcionario", "mora").map((c) => c.id)).toEqual(["3"]);
  });

  it("al vincular se ofrecen las fichas activas: las libres primero y las que ya tienen cuenta, marcadas y con su correo", () => {
    const fichas = fichasParaVincular(
      [
        { id: "b", codigo: "BCL-002", nombres: "Luis", activo: true, tiene_acceso: true },
        { id: "a", codigo: "BCL-001", nombres: "Ana", activo: true, tiene_acceso: false },
        { id: "c", codigo: "BCL-003", nombres: "Eva", activo: false, tiene_acceso: false },
      ],
      [cuenta({ empleadoId: "b", correo: "luis@correo.test" })],
      "ya tiene cuenta",
    );
    expect(fichas).toEqual([
      { valor: "a", titulo: "BCL-001 · Ana", ocupadaPor: null },
      { valor: "b", titulo: "BCL-002 · Luis — ya tiene cuenta", ocupadaPor: "luis@correo.test" },
    ]);
  });
});
