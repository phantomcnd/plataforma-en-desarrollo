import { describe, it, expect } from "vitest";
import { invalidaciones } from "./invalidaciones";
describe("Grupo 6: invalidaciones", () => {
  it.each([
    "crear_solicitud",
    "aprobar_solicitud",
    "rechazar_solicitud",
    "anular_solicitud",
    "registrar_timbre_manual",
    "marcar_timbre",
    "anular_timbre",
    "confirmar_importacion_personal",
    "confirmar_importacion_timbres",
    "confirmar_importacion_saldos",
    "registrar_ajuste_saldo",
    "dar_baja_funcionario",
    "reactivar_funcionario",
    "registrar_novedad",
    "guardar_planificacion",
    "marcar_aviso_leido",
    "invitar_cuenta",
    "asignar_rol",
    "vincular_cuenta_ficha",
    "guardar_funcionario",
    "guardar_catalogo",
  ])("incluye %s", (rpc) => expect(invalidaciones[rpc]?.length).toBeGreaterThan(0));
  it("leer aviso no recarga todos los módulos", () =>
    expect(invalidaciones["marcar_aviso_leido"]).toEqual(["avisos_pendientes"]));
  it("guardar un parámetro refresca el saldo", () =>
    expect(invalidaciones["guardar_catalogo"]).toEqual(
      expect.arrayContaining(["saldo_vacaciones"]),
    ));
  it("aprobar refresca asistencia y saldo", () =>
    expect(invalidaciones["aprobar_solicitud"]).toEqual(
      expect.arrayContaining(["asistencia_periodo", "saldo_vacaciones"]),
    ));
});
