import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { ErrorServidor } from "@/compartido/datos/rpc";
import { LIMITE_PETICION } from "@/compartido/datos/limites";
import { textos } from "@/compartido/textos/textos";
import { argumentosConfirmar, cabeAlConfirmar, excedeLimite } from "./argumentosImportacion";

const { leer, llamar, confirmar } = vi.hoisted(() => ({
  leer: vi.fn(),
  llamar: vi.fn(),
  confirmar: vi.fn(),
}));
vi.mock("@/compartido/datos/plantillas", async (original) => ({
  ...(await original<typeof import("@/compartido/datos/plantillas")>()),
  leerPlantilla: leer,
}));
vi.mock("@/compartido/datos/rpc", async (original) => ({
  ...(await original<typeof import("@/compartido/datos/rpc")>()),
  llamarRpc: llamar,
}));
vi.mock("@/compartido/datos/consultas", () => ({
  useAccion: () => ({ mutateAsync: confirmar, isPending: false }),
}));

import { useImportacion } from "./useImportacion";

const fila = { nombres: "Ana", documento: "1" };
const vista = (huella: string) => ({
  total: 1,
  correctas: 0,
  existentes: 1,
  con_error: 0,
  filas: [{ fila: 1, estado: "existente", errores: [] }],
  huella,
});

beforeEach(() => {
  leer.mockReset().mockResolvedValue([{ fila: 2, valores: fila }]);
  llamar.mockReset();
  confirmar.mockReset();
});

describe("argumentos de la confirmación", () => {
  it("la carga de personal manda la huella y si se sobrescribe; la de timbres no", () => {
    expect(argumentosConfirmar("personal", [fila], "a.xlsx", true, "h1")).toEqual({
      p_filas: [fila],
      p_archivo: "a.xlsx",
      p_sobrescribir_existentes: true,
      p_huella: "h1",
    });
    expect(argumentosConfirmar("timbres", [fila], "t.xlsx", false)).toEqual({
      p_filas: [fila],
      p_archivo: "t.xlsx",
    });
  });
  it("sin huella (el servidor aún no la da) no manda el campo", () => {
    expect(argumentosConfirmar("personal", [fila], "a.xlsx", false)).not.toHaveProperty("p_huella");
  });
  it("mide el mismo objeto que se envía: lo que el servidor mediría", () => {
    const grande = Array.from({ length: 4000 }, (_, i) => ({
      nombres: "x".repeat(1000),
      n: String(i),
    }));
    const args = argumentosConfirmar("personal", grande, "a.xlsx", true, "h".repeat(32));
    expect(excedeLimite(args)).toBe(JSON.stringify(args).length > LIMITE_PETICION);
    expect(excedeLimite(args)).toBe(true);
    expect(cabeAlConfirmar("personal", grande, "a.xlsx")).toBe(false);
    expect(cabeAlConfirmar("personal", [fila], "a.xlsx")).toBe(true);
  });
  it("la medida previa nunca queda por debajo de lo que de verdad se envía", () => {
    // Un archivo justo en el borde: si la medida previa lo acepta, el envío real (con true o false) también cabe.
    const una = (n: number) => [{ nombres: "x".repeat(n) }];
    let n = 3_999_900;
    while (!cabeAlConfirmar("personal", una(n), "a.xlsx")) n -= 10;
    for (const sobrescribir of [true, false])
      expect(
        excedeLimite(
          argumentosConfirmar("personal", una(n), "a.xlsx", sobrescribir, "h".repeat(32)),
        ),
      ).toBe(false);
  });
});

describe("guardar tras una vista previa obsoleta", () => {
  it("manda la huella de lo que se vio", async () => {
    llamar.mockResolvedValueOnce(vista("h1"));
    confirmar.mockResolvedValueOnce({ aplicadas: 1, omitidas: 0 });
    const { result } = renderHook(() => useImportacion("personal"));
    await act(() => result.current.elegir(new File(["x"], "a.xlsx")));
    await act(() => result.current.guardar(true));
    expect(confirmar).toHaveBeenCalledWith(expect.objectContaining({ p_huella: "h1" }));
    expect(result.current.resultado).toEqual({ aplicadas: 1, omitidas: 0 });
  });

  it("si el servidor dice que cambió algo, no se guarda, se explica y se vuelve a revisar con la huella nueva", async () => {
    llamar.mockResolvedValueOnce(vista("h1")).mockResolvedValueOnce(vista("h2"));
    confirmar
      .mockRejectedValueOnce(new ErrorServidor("VISTA_OBSOLETA"))
      .mockResolvedValueOnce({ aplicadas: 1, omitidas: 0 });
    const { result } = renderHook(() => useImportacion("personal"));
    await act(() => result.current.elegir(new File(["x"], "a.xlsx")));
    await act(() => result.current.guardar(true));
    expect(result.current.resultado).toBeUndefined();
    expect(result.current.error).toBe(textos.errores.VISTA_OBSOLETA);
    expect(llamar).toHaveBeenCalledTimes(2);
    expect(result.current.vista?.huella).toBe("h2");
    // Con la revisión nueva sí se puede guardar, con la huella nueva.
    await act(() => result.current.guardar(true));
    expect(confirmar).toHaveBeenLastCalledWith(expect.objectContaining({ p_huella: "h2" }));
    expect(result.current.resultado).toEqual({ aplicadas: 1, omitidas: 0 });
  });

  it("un archivo que no cabe se rechaza antes de la vista previa", async () => {
    leer.mockResolvedValueOnce([{ fila: 2, valores: { nombres: "x".repeat(LIMITE_PETICION) } }]);
    const { result } = renderHook(() => useImportacion("personal"));
    await act(() => result.current.elegir(new File(["x"], "a.xlsx")));
    expect(result.current.error).toBe(textos.importacion.demasiadoGrande);
    expect(llamar).not.toHaveBeenCalled();
  });
});
