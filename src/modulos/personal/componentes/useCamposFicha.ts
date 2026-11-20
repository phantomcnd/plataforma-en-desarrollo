import { useConsulta } from "@/compartido/datos/consultas";
import type { Campo } from "@/compartido/componentes/Formulario";
import { etiqueta } from "@/compartido/textos/textos";
import type { Lista } from "@/compartido/datos/rpc";
const tipos = (valores: string[]) => valores.map((x) => ({ valor: x, titulo: etiqueta(x) }));
const useCatalogo = (nombre: string) =>
  useConsulta<Lista>("listar_catalogo", { p_catalogo: nombre, p_limite: 5000 });
/** Opciones activas de un catálogo. `porNombre`: la ficha guarda el nombre (cargo) y no el id. */
const lista = (q: ReturnType<typeof useCatalogo>, porNombre = false) => ({
  opciones:
    q.data?.filas
      .filter((f) => f["activo"])
      .map((f) => ({
        valor: String(f[porNombre ? "nombre" : "id"]),
        titulo: String(f["nombre"]),
      })) ?? [],
  cargando: q.data === undefined,
});
/** Campos de la ficha de una persona (los usan «Nueva persona» y «Editar ficha»). */
export function useCamposFicha(): Campo[] {
  const dep = useCatalogo("departamentos");
  const car = useCatalogo("cargos");
  const reg = useCatalogo("regimenes");
  const hor = useCatalogo("horarios");
  return [
    { clave: "nombres" },
    { clave: "tipo_documento", opciones: tipos(["cedula", "pasaporte"]) },
    { clave: "documento" },
    { clave: "correo", tipo: "email" },
    { clave: "cargo", ...lista(car, true) },
    { clave: "departamento_id", ...lista(dep) },
    { clave: "tipo_personal", opciones: tipos(["operativo", "administrativo"]) },
    { clave: "regimen_id", ...lista(reg) },
    { clave: "horario_id", ...lista(hor) },
    { clave: "fecha_ingreso", tipo: "date" },
  ];
}
