import { describe, expect, it } from "vitest";
import { pasosDeLaSolicitud } from "./pasosSolicitud";

const primera = {
  etapa: "primera",
  decision: "aprobada",
  nombre: "Carlos Navas",
  fecha: "2026-11-23T21:50:00Z",
  motivo: null,
};

describe("pasosDeLaSolicitud", () => {
  it("pendiente con jefe: le toca al jefe y después a Talento Humano", () => {
    const p = pasosDeLaSolicitud({ estado: "pendiente", requiere_primera: true }, []);
    expect(p.map((x) => x.estado)).toEqual(["pendiente", "por_venir"]);
    expect(p[0]?.quien).toBe("Jefe del departamento");
  });

  it("aprobada por el jefe: lo hecho en verde y la final pendiente", () => {
    const p = pasosDeLaSolicitud({ estado: "aprobada_jefe", requiere_primera: true }, [primera]);
    expect(p.map((x) => x.estado)).toEqual(["hecho", "pendiente"]);
    expect(p[1]?.quien).toBe("Talento Humano o Administrador");
  });

  it("sin observación no escribe «No registrado»", () => {
    const p = pasosDeLaSolicitud({ estado: "aprobada", requiere_primera: true }, [primera]);
    expect(p).toHaveLength(1);
    expect(p[0]?.nota).toBeUndefined();
  });

  it("rechazada: el paso sale en rojo y no quedan pasos por venir", () => {
    const p = pasosDeLaSolicitud({ estado: "rechazada", requiere_primera: true }, [
      { ...primera, decision: "rechazada", motivo: "Sin cobertura" },
    ]);
    expect(p).toHaveLength(1);
    expect(p[0]?.estado).toBe("rechazado");
    expect(p[0]?.nota).toBe("Sin cobertura");
  });

  it("con los datos de la 0066: primer paso «Solicitud enviada» y el nombre del jefe pendiente", () => {
    const p = pasosDeLaSolicitud(
      {
        estado: "pendiente",
        requiere_primera: true,
        nombres: "Juan Moya",
        enviada_en: "2026-11-23T21:40:00Z",
        jefe_nombre: "Carlos Navas",
      },
      [],
    );
    expect(p.map((x) => x.titulo)).toEqual([
      "Solicitud enviada",
      "Primera aprobación",
      "Aprobación final",
    ]);
    expect(p[0]?.estado).toBe("hecho");
    expect(p[0]?.quien).toBe("Juan Moya");
    expect(p[1]?.quien).toBe("Carlos Navas");
  });
});
