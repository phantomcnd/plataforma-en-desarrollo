import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Formulario } from "./Formulario";
import { textos } from "../textos/textos";
import { ErrorServidor } from "../datos/rpc";
import type { AdjuntoSubido } from "../datos/adjuntos";

const { guardar, subir, descartar } = vi.hoisted(() => ({
  guardar: vi.fn(),
  subir: vi.fn(),
  descartar: vi.fn(),
}));
vi.mock("../datos/consultas", () => ({
  useAccion: () => ({ mutateAsync: guardar, isPending: false }),
}));
vi.mock("../datos/adjuntos", async (original) => ({
  ...(await original<typeof import("../datos/adjuntos")>()),
  subirAdjunto: subir,
  descartarSubido: descartar,
}));

let contador = 0;
beforeEach(() => {
  contador = 0;
  guardar.mockReset();
  descartar.mockReset();
  subir.mockReset();
  subir.mockImplementation(
    async (_b: string, empleado: string) => `${empleado}/subida-${++contador}.pdf`,
  );
});
afterEach(cleanup);

const campos = [
  {
    clave: "empleado_id",
    opciones: [
      { valor: "ana", titulo: "Ana" },
      { valor: "luis", titulo: "Luis" },
    ],
  },
  { clave: "adjunto_path", tipo: "file" },
];
const pdf = (nombre = "respaldo.pdf") => new File(["x"], nombre, { type: "application/pdf" });

function abrir() {
  const alCerrar = vi.fn();
  const vista = render(
    <Formulario
      titulo="Prueba"
      campos={campos}
      nombre="crear_solicitud"
      convertir={(v) => ({ ruta: v["adjunto_path"], empleado: v["empleado_id"] })}
      adjuntos={{ bucket: "adjuntos-solicitudes", empleado: undefined }}
      alCerrar={alCerrar}
    />,
  );
  const elegirPersona = (valor: string) =>
    fireEvent.change(screen.getByRole("combobox"), { target: { value: valor } });
  const elegirArchivo = (f: File) =>
    fireEvent.change(vista.baseElement.querySelector("input[type=file]") as HTMLInputElement, {
      target: { files: [f] },
    });
  const enviar = async () => {
    fireEvent.click(screen.getByRole("button", { name: textos.comun.guardar }));
    await waitFor(() =>
      expect(guardar.mock.calls.length + subir.mock.calls.length).toBeGreaterThan(0),
    );
  };
  return { ...vista, alCerrar, elegirPersona, elegirArchivo, enviar };
}
const rutas = (): string[] => descartar.mock.calls.map((c) => (c[0] as AdjuntoSubido).ruta);

describe("respaldo subido en un formulario", () => {
  it("si falla el guardado y se reintenta con lo mismo, se reutiliza el archivo ya subido", async () => {
    guardar.mockRejectedValueOnce(new ErrorServidor("ERROR_CONEXION")).mockResolvedValueOnce({});
    const f = abrir();
    f.elegirPersona("ana");
    f.elegirArchivo(pdf());
    await f.enviar();
    await waitFor(() => expect(guardar).toHaveBeenCalledTimes(1));
    await f.enviar();
    await waitFor(() => expect(guardar).toHaveBeenCalledTimes(2));
    expect(subir).toHaveBeenCalledTimes(1);
    expect(guardar.mock.calls[1]?.[0]).toEqual({ ruta: "ana/subida-1.pdf", empleado: "ana" });
  });

  it("si cambia la persona antes de reintentar, la ruta anterior se descarta y se sube de nuevo para la nueva", async () => {
    guardar.mockRejectedValueOnce(new ErrorServidor("ERROR_CONEXION")).mockResolvedValueOnce({});
    const f = abrir();
    f.elegirPersona("ana");
    f.elegirArchivo(pdf());
    await f.enviar();
    await waitFor(() => expect(guardar).toHaveBeenCalledTimes(1));
    f.elegirPersona("luis");
    await waitFor(() => expect(rutas()).toEqual(["ana/subida-1.pdf"]));
    await f.enviar();
    await waitFor(() => expect(guardar).toHaveBeenCalledTimes(2));
    expect(subir).toHaveBeenCalledTimes(2);
    expect(subir.mock.calls[1]?.[1]).toBe("luis");
    expect(guardar.mock.calls[1]?.[0]).toEqual({ ruta: "luis/subida-2.pdf", empleado: "luis" });
  });

  it("si se elige otro archivo, el anterior se descarta y se sube el nuevo", async () => {
    guardar.mockRejectedValueOnce(new ErrorServidor("ERROR_CONEXION")).mockResolvedValueOnce({});
    const f = abrir();
    f.elegirPersona("ana");
    f.elegirArchivo(pdf("uno.pdf"));
    await f.enviar();
    await waitFor(() => expect(guardar).toHaveBeenCalledTimes(1));
    f.elegirArchivo(pdf("dos.pdf"));
    expect(rutas()).toEqual(["ana/subida-1.pdf"]);
    await f.enviar();
    await waitFor(() => expect(guardar).toHaveBeenCalledTimes(2));
    expect(guardar.mock.calls[1]?.[0]).toEqual({ ruta: "ana/subida-2.pdf", empleado: "ana" });
  });

  it("si se cierra el formulario después de un guardado fallido, el respaldo queda descartado", async () => {
    guardar.mockRejectedValueOnce(new ErrorServidor("ERROR_CONEXION"));
    const f = abrir();
    f.elegirPersona("ana");
    f.elegirArchivo(pdf());
    await f.enviar();
    await waitFor(() => expect(guardar).toHaveBeenCalledTimes(1));
    f.unmount();
    expect(rutas()).toEqual(["ana/subida-1.pdf"]);
  });

  it("si se guardó bien, el respaldo pertenece a la solicitud y no se descarta al cerrar", async () => {
    guardar.mockResolvedValueOnce({});
    const f = abrir();
    f.elegirPersona("ana");
    f.elegirArchivo(pdf());
    await f.enviar();
    await waitFor(() => expect(f.alCerrar).toHaveBeenCalled());
    f.unmount();
    expect(descartar).not.toHaveBeenCalled();
  });

  it("sin haber subido nada, cerrar el formulario no descarta nada", () => {
    const f = abrir();
    f.unmount();
    expect(descartar).not.toHaveBeenCalled();
  });
});
