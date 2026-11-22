import { describe, expect, it } from "vitest";
import { cedulaValida, filtrar, filtroCedula, filtroPasaporte, validarCampos } from "./validacion";
import type { Campo } from "../componentes/CampoFormulario";
describe("cedulaValida", () => {
  it("acepta una cédula con dígito verificador correcto", () =>
    expect(cedulaValida("1723456784")).toBe(true));
  it("rechaza un dígito verificador incorrecto, letras y largo distinto", () => {
    expect(cedulaValida("1723456785")).toBe(false);
    expect(cedulaValida("17234567a4")).toBe(false);
    expect(cedulaValida("172345678")).toBe(false);
  });
  it("rechaza provincia inexistente y tercer dígito mayor a 5", () => {
    expect(cedulaValida("9923456784")).toBe(false);
    expect(cedulaValida("1763456784")).toBe(false);
  });
});
describe("validarCampos", () => {
  const campos: Campo[] = [
    { clave: "nombres" },
    { clave: "tipo_documento", opciones: [{ valor: "cedula", titulo: "Cédula" }] },
    { clave: "documento" },
    { clave: "correo", tipo: "email" },
    { clave: "fecha_desde", tipo: "date" },
    { clave: "fecha_hasta", tipo: "date", opcional: true },
    { clave: "motivo", tipo: "area" },
  ];
  const bien = {
    nombres: "María Pérez",
    tipo_documento: "cedula",
    documento: "1723456784",
    correo: "maria@correo.com",
    fecha_desde: "2026-11-02",
    fecha_hasta: "",
    motivo: "Cita médica de control",
  };
  it("no marca nada cuando todo está bien (y el opcional vacío)", () =>
    expect(validarCampos(campos, bien)).toEqual({}));
  it("rechaza un correo con ñ o tildes", () => {
    expect(
      validarCampos(campos, { ...bien, correo: "angel.baño@gmail.com" })["correo"],
    ).toBeTruthy();
    expect(validarCampos(campos, { ...bien, correo: "maría@correo.com" })["correo"]).toBeTruthy();
    expect(validarCampos(campos, { ...bien, correo: "ana.perez+rh@correo.com.ec" })).toEqual({});
  });
  it("marca los obligatorios vacíos", () => {
    const e = validarCampos(campos, { ...bien, nombres: " ", correo: "", tipo_documento: "" });
    expect(Object.keys(e).sort()).toEqual(["correo", "nombres", "tipo_documento"]);
  });
  it("marca cédula, correo, nombre y motivo mal escritos", () => {
    const e = validarCampos(campos, {
      ...bien,
      documento: "1723456785",
      correo: "maria@",
      nombres: "M4ria",
      motivo: "corto",
    });
    expect(Object.keys(e).sort()).toEqual(["correo", "documento", "motivo", "nombres"]);
  });
  it("marca una fecha final anterior a la inicial y una fecha imposible", () => {
    expect(
      validarCampos(campos, { ...bien, fecha_hasta: "2026-11-01" })["fecha_hasta"],
    ).toBeTruthy();
    expect(
      validarCampos(campos, { ...bien, fecha_desde: "2026-02-31" })["fecha_desde"],
    ).toBeTruthy();
  });
});
describe("horas de salida y regreso", () => {
  const porHoras: Campo[] = [
    { clave: "fecha_desde", tipo: "date" },
    { clave: "hora_desde", tipo: "time" },
    { clave: "hora_hasta", tipo: "time" },
  ];
  const conDias: Campo[] = [...porHoras, { clave: "fecha_hasta", tipo: "date" }];
  const v = { fecha_desde: "2026-11-02", hora_desde: "08:00", hora_hasta: "07:00" };
  it("un solo día: el regreso debe ser después de la salida", () => {
    expect(validarCampos(porHoras, v)["hora_hasta"]).toBeTruthy();
    expect(validarCampos(porHoras, { ...v, hora_hasta: "08:00" })["hora_hasta"]).toBeTruthy();
    expect(validarCampos(porHoras, { ...v, hora_hasta: "09:30" })).toEqual({});
  });
  it("operativo, otro día: puede regresar a una hora menor (guardia de 24 h)", () =>
    expect(
      validarCampos(conDias, { ...v, fecha_hasta: "2026-11-03", hora_hasta: "08:00" }),
    ).toEqual({}));
  it("operativo, mismo día: el regreso debe ser después de la salida", () =>
    expect(validarCampos(conDias, { ...v, fecha_hasta: "2026-11-02" })["hora_hasta"]).toBeTruthy());
});
describe("reglas del servidor que se avisan antes de enviar", () => {
  it("un número marcado como positivo no acepta cero", () => {
    const c: Campo[] = [{ clave: "valor", tipo: "number", positivo: true }];
    expect(validarCampos(c, { valor: "0" })["valor"]).toBeTruthy();
    expect(validarCampos(c, { valor: "8" })).toEqual({});
  });
  it("una fecha respeta su mínimo y su máximo", () => {
    const c: Campo[] = [
      { clave: "fecha_corte", tipo: "date", minimo: "2020-01-01", maximo: "2026-11-22" },
    ];
    expect(validarCampos(c, { fecha_corte: "2019-12-31" })["fecha_corte"]).toContain("01/01/2020");
    expect(validarCampos(c, { fecha_corte: "2026-11-23" })["fecha_corte"]).toContain("22/11/2026");
    expect(validarCampos(c, { fecha_corte: "2026-11-22" })).toEqual({});
  });
  it("un momento no puede ser posterior a ahora", () => {
    const c: Campo[] = [{ clave: "momento", tipo: "datetime-local", maximo: "2026-11-22T08:00" }];
    expect(validarCampos(c, { momento: "2026-11-22T08:01" })["momento"]).toBeTruthy();
    expect(validarCampos(c, { momento: "2026-11-22T07:59" })).toEqual({});
  });
  it("los días de un horario son obligatorios salvo que sean opcionales", () => {
    expect(validarCampos([{ clave: "dias_semana", tipo: "dias" }], {})["dias_semana"]).toBeTruthy();
    expect(validarCampos([{ clave: "dias_semana", tipo: "dias", opcional: true }], {})).toEqual({});
  });
});
describe("filtros del número de documento", () => {
  it("la cédula solo admite números y hasta 10", () => {
    expect(filtroCedula("05a0-2345 678999")).toBe("0502345678");
  });
  it("el pasaporte solo admite letras y números, en mayúscula y hasta 13", () => {
    expect(filtroPasaporte("ab-12 cd34ef5678xyz")).toBe("AB12CD34EF567");
  });
  it("al cambiar el tipo de documento se vuelve a filtrar el número", () => {
    const campos: Campo[] = [
      { clave: "tipo_documento" },
      {
        clave: "documento",
        dinamico: (v) => ({
          filtro: v["tipo_documento"] === "pasaporte" ? filtroPasaporte : filtroCedula,
        }),
      },
    ];
    const valores = { tipo_documento: "cedula", documento: "X12345678901" };
    expect(filtrar(campos, valores)["documento"]).toBe("1234567890");
  });
});
describe("nombre igual que en el servidor", () => {
  const campos: Campo[] = [{ clave: "nombres" }];
  const error = (nombres: string) => validarCampos(campos, { nombres })["nombres"] ?? "";
  it("acepta letras del español, apóstrofo, punto y guion", () => {
    expect(error("Ñuñez O’Brien-Pérez Jr.")).toBe("");
  });
  it("rechaza letras que el servidor no acepta y nombres de más de 120 caracteres", () => {
    expect(error("François")).not.toBe("");
    expect(error("A".repeat(121))).not.toBe("");
  });
});
