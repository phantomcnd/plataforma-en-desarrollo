import { describe, expect, it } from "vitest";
import { consecuenciaAprobar, mensajeAprobacion } from "./solicitud";
import { pasosDeLaSolicitud } from "./pasosSolicitud";
import { etiqueta } from "../textos/textos";
import { LIMITE_PETICION } from "../datos/limites";

describe("mensaje al aprobar (según lo que responde el servidor)", () => {
  it("si el servidor la dejó «Aprobada», se dice que quedó aprobada (aunque antes estuviera Pendiente)", () => {
    const m = mensajeAprobacion({ id: "x", estado: "aprobada" }, "Ana Paz");
    expect(m).toContain("Quedó Aprobada");
    expect(m).toContain("Ana Paz");
  });
  it("si pasó a la aprobación final, se dice que ahora la revisa Talento Humano", () => {
    expect(mensajeAprobacion({ estado: "aprobada_jefe" }, "Ana Paz")).toContain("aprobación final");
  });
  it("sin respuesta clara no afirma que quedó aprobada ni que pasó a otra etapa", () => {
    for (const r of [undefined, null, {}, { estado: "otra_cosa" }]) {
      const m = mensajeAprobacion(r, "Ana Paz");
      expect(m).not.toContain("Quedó Aprobada");
      expect(m).not.toContain("Falta la aprobación final");
      expect(m).toContain("Ana Paz");
    }
  });
  it("si Talento Humano o el Administrador dio la primera, se dice que fue en lugar del jefe y que puede dar también la final", () => {
    const m = mensajeAprobacion({ estado: "aprobada_jefe" }, "Ana Paz", true);
    expect(m).toContain("en lugar del jefe");
    expect(m).toContain("usted u otra cuenta");
    expect(mensajeAprobacion({ estado: "aprobada" }, "Ana Paz", true)).toContain("Quedó Aprobada");
  });
  it("antes de aprobar, quien cubre al jefe sabe que podrá dar también la final", () => {
    const f = { estado: "pendiente", requiere_primera: true };
    expect(consecuenciaAprobar(f, true)).toContain("en lugar del jefe");
    expect(consecuenciaAprobar(f)).not.toContain("en lugar del jefe");
    expect(consecuenciaAprobar({ estado: "aprobada_jefe", requiere_primera: false }, true)).toBe(
      "Con su aprobación quedará Aprobada.",
    );
  });
  it("la etapa final la nombra con Talento Humano o el Administrador", () => {
    expect(mensajeAprobacion({ estado: "aprobada_jefe" }, "Ana Paz")).toContain("Administrador");
  });
});

describe("primera aprobación dada en lugar del jefe", () => {
  const paso = { etapa: "primera", decision: "aprobada", nombre: "Rosa Mena", fecha: null };
  it("la línea de tiempo lo aclara cuando el servidor lo informa", () => {
    const p = pasosDeLaSolicitud({ estado: "aprobada_jefe", requiere_primera: true }, [
      { ...paso, como_suplente: true },
    ]);
    expect(p[0]?.rotulo).toBe("En lugar del jefe");
  });
  it("sin el dato, queda como siempre", () => {
    const p = pasosDeLaSolicitud({ estado: "aprobada_jefe", requiere_primera: true }, [paso]);
    expect(p[0]?.rotulo).toBeUndefined();
  });
});

describe("etiquetas", () => {
  it("«Sin jefe asignado» y las demás etiquetas sueltas ya no caen en «No registrado»", () => {
    expect(etiqueta("sin_jefe")).toBe("Sin jefe asignado");
    expect(etiqueta("sin_aprobador")).toBe("Sin aprobador disponible");
    expect(etiqueta("clave_que_no_existe")).toBe("No registrado");
  });
});

describe("límite de lo que se manda al servidor", () => {
  it("es de 4 MB de texto", () => {
    expect(LIMITE_PETICION).toBe(4_000_000);
  });
});

describe("qué pasará si se aprueba", () => {
  it("con primera aprobación pendiente, pasa a Talento Humano", () => {
    expect(consecuenciaAprobar({ estado: "pendiente", requiere_primera: true })).toContain(
      "Administrador",
    );
  });
  it("sin primera aprobación o ya con ella, queda Aprobada", () => {
    expect(consecuenciaAprobar({ estado: "pendiente", requiere_primera: false })).toContain(
      "Aprobada",
    );
    expect(consecuenciaAprobar({ estado: "aprobada_jefe", requiere_primera: true })).toContain(
      "Aprobada",
    );
  });
  it("si el servidor aún no lo informa, no promete nada", () => {
    expect(consecuenciaAprobar({ estado: "pendiente" })).toBe("");
  });
});
