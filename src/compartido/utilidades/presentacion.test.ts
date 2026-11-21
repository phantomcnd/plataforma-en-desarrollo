import { describe, expect, it } from "vitest";
import { duracion, presentarSolicitud } from "./solicitud";
import { eventosSinJustificar, presentarDia } from "./asistencia";

describe("duración de una solicitud", () => {
  it("usa singular y plural", () => {
    expect(duracion(1, "dias")).toBe("1 día");
    expect(duracion(7, "dias")).toBe("7 días");
    expect(duracion(1, "horas")).toBe("1 hora");
    expect(duracion(6, "horas")).toBe("6 horas");
  });
  it("muestra las fracciones con coma", () => expect(duracion(2.5, "dias")).toBe("2,5 días"));
});

describe("presentarSolicitud", () => {
  const base = {
    id: "a",
    tipo: "permiso_personal",
    tipo_permiso: "Atención médica",
    fecha_desde: "2026-11-02",
    fecha_hasta: "2026-11-02",
    hora_desde: "09:00:00",
    hora_hasta: "11:00:00",
    cantidad: 2,
    unidad: "horas",
  };
  it("pone el nombre del permiso, las horas y la duración", () => {
    expect(presentarSolicitud(base)).toMatchObject({
      id: "a",
      tipo: "Atención médica",
      fecha_desde: "02/11/2026 09:00",
      fecha_hasta: "02/11/2026 11:00",
      duracion: "2 horas",
    });
  });
  it("sin hora muestra solo la fecha, y las vacaciones se llaman «Vacaciones»", () =>
    expect(
      presentarSolicitud({
        ...base,
        tipo: "vacaciones",
        tipo_permiso: null,
        hora_desde: null,
        hora_hasta: null,
        cantidad: 3,
        unidad: "dias",
      }),
    ).toMatchObject({ tipo: "Vacaciones", fecha_desde: "02/11/2026", duracion: "3 días" }));
  it("una justificación no lleva duración", () =>
    expect(
      presentarSolicitud({ ...base, tipo: "justificacion", tipo_permiso: null })["duracion"],
    ).toBeNull());
});

describe("presentarDia", () => {
  const dia = {
    empleado_id: "e1",
    fecha: "2026-11-02",
    timbres: [
      { tipo: "entrada", momento: "2026-11-02T13:12:00Z" },
      { tipo: "salida", momento: "2026-11-02T22:00:00Z" },
    ],
    atraso: 12,
    salida_anticipada: 0,
    exceso_almuerzo: 0,
    falta: false,
    justificado_atraso: false,
    justificado_salida: false,
    justificado_falta: false,
    incompleto: false,
    cobertura: false,
  };
  it("saca la entrada y la salida en hora de Ecuador y dice qué pasó", () =>
    expect(presentarDia(dia)).toMatchObject({
      entrada: "08:12",
      salida_marcada: "17:00",
      novedad: "Atraso de 12 min",
    }));
  it("un día sin novedad lo dice", () =>
    expect(presentarDia({ ...dia, atraso: 0 })["novedad"]).toBe("Sin novedad"));
  it("distingue lo justificado y la falta", () => {
    expect(presentarDia({ ...dia, justificado_atraso: true })["novedad"]).toBe(
      "Atraso de 12 min (justificado)",
    );
    expect(presentarDia({ ...dia, timbres: [], atraso: 0, falta: true })["novedad"]).toBe("Falta");
  });
  it("solo ofrece justificar lo que no está justificado", () => {
    expect(eventosSinJustificar({ ...dia, falta: true })).toEqual(["falta", "atraso"]);
    expect(eventosSinJustificar({ ...dia, justificado_atraso: true })).toEqual([]);
  });
});
