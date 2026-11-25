import { useConsulta } from "@/compartido/datos/consultas";
import type { Campo } from "@/compartido/componentes/Formulario";
import { etiqueta, textos } from "@/compartido/textos/textos";
import { flujo } from "@/compartido/textos/flujo";
import type { Lista } from "@/compartido/datos/rpc";
import { TODAS } from "@/compartido/datos/rpc";
import { filtroCedula, filtroPasaporte } from "@/compartido/utilidades/validacion";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { valor } from "@/compartido/utilidades/valor";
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
export function useCamposFicha(
  conAcceso: boolean,
  conCuenta = false,
  mostrarJefes = true,
): Campo[] {
  const dep = useCatalogo("departamentos");
  const aprobacion = useConsulta<{
    departamentos: {
      id: string;
      jefe: { nombres: string; cargo: string | null } | null;
    }[];
  }>("flujo_aprobacion", {}, mostrarJefes);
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
      opciones:
        dep.data?.filas
          .filter((f) => f["activo"])
          .map((f) => {
            const nombre = String(f["nombre"]);
            const asignacion = aprobacion.data?.departamentos.find((d) => d.id === String(f["id"]));
            const detalle = aprobacion.isPending
              ? flujo.jefeCargando
              : aprobacion.isError
                ? flujo.jefeNoDisponible
                : asignacion?.jefe
                  ? `${flujo.jefe}: ${asignacion.jefe.nombres}${asignacion.jefe.cargo ? ` · ${asignacion.jefe.cargo}` : ""}`
                  : flujo.sinJefeAsignado;
            return { valor: String(f["id"]), titulo: `${nombre} · ${detalle}` };
          }) ?? [],
      cargando: dep.isPending,
      fallo: dep.isError,
      reintentar: () => void dep.refetch(),
    },
    { clave: "tipo_personal", seccion: puesto, opciones: tipos(["operativo", "administrativo"]) },
    {
      clave: "regimen_id",
      seccion: puesto,
      ...lista(reg),
      ayuda: textos.panel.regimenAyuda,
      dinamico: (v) => {
        if (!v["regimen_id"] || reg.isPending || reg.isError)
          return { ayuda: textos.panel.regimenAyuda };
        const regimen = reg.data?.filas.find((f) => f["id"] === v["regimen_id"]);
        const dias = regimen?.["dias_vacaciones_mes"];
        return {
          ayuda:
            typeof dias === "number" && dias > 0
              ? interpolar(textos.panel.regimenAcumulacion, { n: valor(dias) })
              : textos.panel.regimenSinTasa,
        };
      },
    },
    { clave: "horario_id", seccion: puesto, ...lista(hor) },
    { clave: "fecha_ingreso", seccion: puesto, tipo: "date" },
  ];
}
