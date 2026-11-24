import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CampoFormulario } from "./CampoFormulario";
import { textos } from "../textos/textos";
import { validacion } from "../textos/validacion";

afterEach(cleanup);
const props = { valor: "", error: "", alCambiar: () => {}, alArchivo: () => {} };

describe("lista de opciones que no cargó", () => {
  it("avisa, ofrece reintentar y el botón NO está dentro de la etiqueta del campo", () => {
    const reintentar = vi.fn();
    render(
      <CampoFormulario
        {...props}
        campo={{ clave: "empleado_id", opciones: [], cargando: false, fallo: true, reintentar }}
      />,
    );
    const boton = screen.getByRole("button", { name: textos.comun.reintentar });
    expect(boton.closest("label")).toBeNull();
    fireEvent.click(boton);
    expect(reintentar).toHaveBeenCalledOnce();
    // El aviso no se cuenta como «lista vacía» y el campo queda unido a él.
    expect(screen.queryByText(validacion.sinOpciones)).toBeNull();
    const aviso = screen.getByRole("alert");
    expect(aviso).toHaveTextContent(validacion.falloOpciones);
    expect(screen.getByRole("combobox")).toHaveAttribute(
      "aria-describedby",
      expect.stringContaining(aviso.id),
    );
  });

  it("una lista realmente vacía lo dice, unido al campo, sin botón de reintento", () => {
    render(
      <CampoFormulario
        {...props}
        campo={{ clave: "empleado_id", opciones: [], cargando: false }}
      />,
    );
    const aviso = screen.getByText(validacion.sinOpciones);
    expect(screen.getByRole("combobox")).toHaveAttribute(
      "aria-describedby",
      expect.stringContaining(aviso.id),
    );
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("el nombre del campo no incluye los avisos", () => {
    render(
      <CampoFormulario
        {...props}
        error="Complete este dato."
        campo={{ clave: "empleado_id", opciones: [], fallo: true, reintentar: () => {} }}
      />,
    );
    expect(screen.getByRole("combobox", { name: /^Funcionario/ })).toBeInTheDocument();
    expect(screen.getByRole("combobox").getAttribute("aria-describedby")).toContain(
      "error-empleado_id",
    );
  });
});
