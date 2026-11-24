import { useConsulta } from "@/compartido/datos/consultas";
import type { Campo } from "@/compartido/componentes/Formulario";
import { etiqueta, textos } from "@/compartido/textos/textos";
import type { Lista } from "@/compartido/datos/rpc";
import { TODAS } from "@/compartido/datos/rpc";
import { filtroCedula, filtroPasaporte } from "@/compartido/utilidades/validacion";
const tipos = (valores: string[]) => valores.map((x) => ({ valor: x, titulo: etiqueta(x) }));
const useCatalogo = (nombre: string) =>
  useConsulta<Lista>("listar_catalogo", { p_catalogo: nombre, p_limite: TODAS });
/** Opciones activas de un catálogo. `porNombre`: la ficha guarda el nombre (cargo) y no el id. */
const lista = (q: ReturnType<typeof useCatalogo>, porNombre = false) => ({
  opciones:
    q.data?.filas
      .filter((f) => f["activo"])
      .map((f) => ({
        valor: String(f[porNombre ? "nombre" : "id"]),
        titulo: String(f["nombre"]),
      })) ?? [],
  cargando: q.isPending,
  fallo: q.isError,
  reintentar: () => void q.refetch(),
});
/**
 * Campos de la ficha de una persona (los usan «Nueva persona» y «Editar ficha»).
 * `conAcceso`: al guardar se le crea la cuenta, así que se explica qué serán el correo y el documento.
 * `conCuenta`: la persona ya tiene cuenta; su correo de ingreso lo cambia el Administrador, no la ficha.
 */
export function useCamposFicha(conAcceso: boolean, conCuenta = false): Campo[] {
  const dep = useCatalogo("departamentos");
  const car = useCatalogo("cargos");
  const reg = useCatalogo("regimenes");
  const hor = useCatalogo("horarios");
  const personales = textos.panel.seccionPersonales;
  const puesto = textos.panel.seccionPuestoHorario;
  return [
    { clave: "nombres", seccion: personales, placeholder: textos.panel.ejemploNombre },
    { clave: "tipo_documento", seccion: personales, opciones: tipos(["cedula", "pasaporte"]) },
    {
      clave: "documento",
      seccion: personales,
      dinamico: (v) =>
        v["tipo_documento"] === "pasaporte"
          ? { maxLength: 13, filtro: filtroPasaporte, placeholder: textos.panel.ejemploPasaporte }
          : {
              maxLength: 10,
              inputMode: "numeric",
              filtro: filtroCedula,
              placeholder: textos.panel.ejemploCedula,
            },
      ...(conAcceso ? { ayuda: textos.panel.ayudaDocumento } : {}),
    },
    {
      clave: "correo",
      seccion: personales,
      tipo: "email",
      placeholder: textos.panel.ejemploCorreo,
      ...(conCuenta
        ? { soloLectura: true, ayuda: textos.panel.correoSoloLectura }
        : conAcceso
          ? { ayuda: textos.panel.ayudaCorreo }
          : {}),
    },
    { clave: "cargo", seccion: puesto, ayuda: textos.panel.ayudaCargo, ...lista(car, true) },
    {
      clave: "departamento_id",
      seccion: puesto,
      ayuda: textos.panel.ayudaDepartamento,
      ...lista(dep),
    },
    { clave: "tipo_personal", seccion: puesto, opciones: tipos(["operativo", "administrativo"]) },
    { clave: "regimen_id", seccion: puesto, ...lista(reg) },
    { clave: "horario_id", seccion: puesto, ...lista(hor) },
    { clave: "fecha_ingreso", seccion: puesto, tipo: "date" },
  ];
}
