import { describe, it, expect } from "vitest";
import { errorAmigable } from "./errores";
import { ErrorServidor } from "../datos/rpc";
import { validarAdjunto } from "../datos/adjuntos";
import { numeroOpcional } from "./numeroOpcional";
import { textos } from "../textos/textos";
describe("Grupo 1: detalle de errores", () => {
  it("muestra los días solicitados y disponibles del servidor", () => {
    const texto = errorAmigable(new ErrorServidor("SALDO_INSUFICIENTE", '{"n":5,"m":3}'));
    expect(texto).toContain("5 días");
    expect(texto).toContain("3 disponibles");
  });
  it("traduce tipo y conserva fechas del cruce", () => {
    expect(
      errorAmigable(
        new ErrorServidor(
          "CRUCE_FECHAS",
          '{"tipo":"vacaciones","numero":"SOL-00007","desde":"2026-11-20","hasta":"2026-11-22"}',
        ),
      ),
    ).toContain("Vacaciones SOL-00007 del 20/11/2026 al 22/11/2026");
  });
  it("el detalle incompleto nunca muestra marcadores", () =>
    expect(errorAmigable(new ErrorServidor("CRUCE_FECHAS", "{}"))).not.toContain("{"));
  it("fuera de plazo para justificar dice cuántos días; sin el dato, el texto general", () => {
    expect(errorAmigable(new ErrorServidor("JUSTIFICACION_FUERA_DE_PLAZO", '{"n":5}'))).toContain(
      "hasta 5 días",
    );
    expect(errorAmigable(new ErrorServidor("JUSTIFICACION_FUERA_DE_PLAZO", '{"n":null}'))).toBe(
      textos.errores.JUSTIFICACION_FUERA_DE_PLAZO,
    );
  });
  it("al aprobar sin saldo, el mensaje es para quien aprueba, no para quien pidió", () =>
    expect(errorAmigable(new ErrorServidor("SALDO_YA_NO_ALCANZA"))).toContain("Rechácela"));
  it("ningún mensaje manda a anular: nadie anula a mano", () =>
    expect(Object.values(textos.errores).join(" ")).not.toMatch(/anul(e|ar)\b/i));
  it("un fallo de red indica conexión", () =>
    expect(errorAmigable(new TypeError("Failed to fetch"))).toBe(textos.errores.ERROR_CONEXION));
});
describe("Grupo 3: valores numéricos", () => {
  it("vacío es undefined, no cero", () => expect(numeroOpcional("")).toBeUndefined());
  it("cero explícito permanece cero", () => expect(numeroOpcional("0")).toBe(0));
});
describe("Grupo 8: adjuntos", () => {
  it.each(["application/pdf", "image/jpeg", "image/png"])(
    "acepta únicamente tipo permitido %s",
    (tipo) =>
      expect(validarAdjunto(new File(["dato"], "falso.exe", { type: tipo }))).toMatch(
        /^(pdf|jpg|png)$/,
      ),
  );
  it("rechaza tipo no permitido", () =>
    expect(() => validarAdjunto(new File(["dato"], "x.pdf", { type: "text/html" }))).toThrow(
      "ARCHIVO_INVALIDO",
    ));
  it("rechaza adjunto de más de 10 MB", () =>
    expect(() =>
      validarAdjunto(new File([new Uint8Array(10485761)], "x.pdf", { type: "application/pdf" })),
    ).toThrow("ARCHIVO_INVALIDO"));
});
