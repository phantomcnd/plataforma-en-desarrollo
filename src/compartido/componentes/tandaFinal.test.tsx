import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { axe } from "jest-axe";
import { Estado } from "./Estado";
import { TablaDatos } from "./TablaDatos";
import { Formulario } from "./Formulario";
import { textos } from "../textos/textos";
const { guardar } = vi.hoisted(() => ({ guardar: vi.fn().mockResolvedValue({}) }));
vi.mock("../datos/consultas", () => ({
  useAccion: () => ({ mutateAsync: guardar, isPending: false }),
}));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  guardar.mockClear();
});
describe("Grupos 4 y 5: estados de tabla", () => {
  it("un error deja reintentar sin carga infinita", () => {
    const refetch = vi.fn();
    render(
      <TablaDatos
        consulta={{ isPending: false, error: new Error("403"), refetch }}
        columnas={["nombres"]}
        pagina={1}
        alPagina={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: textos.comun.reintentar }));
    expect(refetch).toHaveBeenCalledOnce();
  });
  it("a los 15 segundos ofrece reintentar", () => {
    vi.useFakeTimers();
    render(
      <TablaDatos
        consulta={{ isPending: true, error: null, refetch: () => {} }}
        columnas={["nombres"]}
        pagina={1}
        alPagina={() => {}}
      />,
    );
    act(() => vi.advanceTimersByTime(15000));
    expect(screen.getByRole("button", { name: textos.comun.reintentar })).toBeInTheDocument();
  });
  it("la página tiene 25 filas por tramo", () => {
    render(
      <TablaDatos
        consulta={{
          isPending: false,
          error: null,
          data: { filas: [{ nombres: "Ejemplo" }], total: 50 },
          refetch: () => {},
        }}
        columnas={["nombres"]}
        pagina={2}
        alPagina={() => {}}
      />,
    );
    expect(screen.getByText("Mostrando 26–50 de 50")).toBeInTheDocument();
  });
});
describe("Grupo 3: envío declarado", () => {
  it("no envía valores ocultos recibidos", async () => {
    render(
      <Formulario
        titulo={textos.comun.editar}
        campos={[{ clave: "nombres" }]}
        nombre="guardar_funcionario"
        inicial={{ nombres: "Ejemplo", role: "administrador" }}
        convertir={(v) => ({ p_datos: v })}
        alCerrar={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: textos.comun.guardar }));
    await waitFor(() => expect(guardar).toHaveBeenCalledWith({ p_datos: { nombres: "Ejemplo" } }));
  });
});
describe("Grupo 9: accesibilidad", () => {
  it.each(["pendiente", "aprobada_jefe", "aprobada", "rechazada", "anulada"])(
    "estado %s",
    async (estado) => {
      const { container } = render(<Estado valor={estado} label={estado} />);
      expect((await axe(container)).violations).toEqual([]);
    },
  );
  it("tabla y tarjetas con acciones", async () => {
    const { container } = render(
      <TablaDatos
        consulta={{
          isPending: false,
          error: null,
          data: { filas: [{ nombres: "Ejemplo" }], total: 1 },
          refetch: () => {},
        }}
        columnas={["nombres"]}
        pagina={1}
        alPagina={() => {}}
      />,
    );
    expect((await axe(container)).violations).toEqual([]);
  });
  it("formulario con motivo", async () => {
    const { baseElement } = render(
      <Formulario
        titulo={textos.acciones.rechazar}
        campos={[{ clave: "motivo", tipo: "area" }]}
        nombre="rechazar_solicitud"
        convertir={(v) => v}
        alCerrar={() => {}}
      />,
    );
    expect((await axe(baseElement)).violations).toEqual([]);
  });
});
