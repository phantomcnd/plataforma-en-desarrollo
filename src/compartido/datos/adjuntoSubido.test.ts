import { describe, expect, it } from "vitest";

import { adjuntoReutilizable, type AdjuntoSubido } from "./adjuntoSubido";

const f = new File(["x"], "a.pdf", { type: "application/pdf" });
const subido: AdjuntoSubido = {
  bucket: "adjuntos-solicitudes",
  empleado: "ana",
  archivo: f,
  ruta: "ana/x.pdf",
};

describe("adjuntoReutilizable", () => {
  it("sirve si es el mismo archivo, de la misma persona y en el mismo lugar", () => {
    expect(adjuntoReutilizable(subido, "adjuntos-solicitudes", "ana", f)).toBe(true);
  });
  it("no sirve si cambió la persona, el lugar o el archivo", () => {
    expect(adjuntoReutilizable(subido, "adjuntos-solicitudes", "luis", f)).toBe(false);
    expect(adjuntoReutilizable(subido, "adjuntos-novedades", "ana", f)).toBe(false);
    expect(
      adjuntoReutilizable(subido, "adjuntos-solicitudes", "ana", new File(["y"], "b.pdf")),
    ).toBe(false);
  });
  it("no sirve si todavía no se subió nada", () => {
    expect(adjuntoReutilizable(undefined, "adjuntos-solicitudes", "ana", f)).toBe(false);
  });
});
