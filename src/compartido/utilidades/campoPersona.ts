import type { Campo } from "../componentes/CampoFormulario";
import { textos } from "../textos/textos";

/**
 * Campo «Funcionario» para Talento Humano y Administrador. Quien tiene ficha pide por defecto para sí:
 * el campo queda fijo en su nombre y solo se puede cambiar marcando «Registrar a nombre de otra persona».
 * Quien no tiene ficha (un Administrador sin ficha) elige siempre a la persona.
 */
export function camposPersona(
  propioId: string | undefined,
  opciones: { valor: string; titulo: string }[],
  /** Cómo va la carga de la lista de personas: así el campo avisa si todavía carga o si falló (y deja reintentar). */
  lista?: { cargando: boolean; fallo: boolean; reintentar: () => void },
): Campo[] {
  const persona: Campo = {
    clave: "empleado_id",
    opciones,
    ...(lista
      ? { cargando: lista.cargando, fallo: lista.fallo, reintentar: lista.reintentar }
      : {}),
  };
  if (!propioId) return [persona];
  return [
    { clave: "otra_persona", tipo: "casilla", opcional: true },
    {
      ...persona,
      dinamico: (v) =>
        v["otra_persona"] === "1"
          ? {}
          : {
              soloLectura: true,
              valorFijo: propioId,
              ayuda: textos.panel.ayudaFuncionarioPropio,
            },
    },
  ];
}
