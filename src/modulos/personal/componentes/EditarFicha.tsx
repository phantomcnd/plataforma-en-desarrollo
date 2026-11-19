import { useConsulta } from "@/compartido/datos/consultas";
import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import { textos, etiqueta } from "@/compartido/textos/textos";
import type { Fila, Lista } from "@/compartido/datos/rpc";
export function EditarFicha({ ficha, alCerrar }: { ficha: Fila; alCerrar: () => void }) {
  const dep = useConsulta<Lista>("listar_catalogo", {
    p_catalogo: "departamentos",
    p_limite: 5000,
  });
  const reg = useConsulta<Lista>("listar_catalogo", { p_catalogo: "regimenes", p_limite: 5000 });
  const hor = useConsulta<Lista>("listar_catalogo", { p_catalogo: "horarios", p_limite: 5000 });
  const opciones = (q?: Lista) =>
    q?.filas
      .filter((f) => f["activo"])
      .map((f) => ({ valor: String(f["id"]), titulo: String(f["nombre"]) })) ?? [];
  const campos: Campo[] = [
    { clave: "nombres" },
    {
      clave: "tipo_documento",
      opciones: ["cedula", "pasaporte"].map((x) => ({ valor: x, titulo: etiqueta(x) })),
    },
    { clave: "documento" },
    { clave: "correo", tipo: "email", opcional: true },
    { clave: "cargo" },
    { clave: "departamento_id", opciones: opciones(dep.data) },
    {
      clave: "tipo_personal",
      opciones: ["operativo", "administrativo"].map((x) => ({ valor: x, titulo: etiqueta(x) })),
    },
    { clave: "regimen_id", opciones: opciones(reg.data) },
    { clave: "horario_id", opciones: opciones(hor.data) },
    { clave: "fecha_ingreso", tipo: "date" },
  ];
  return (
    <Formulario
      titulo={textos.comun.editar}
      campos={campos}
      nombre="guardar_funcionario"
      inicial={Object.fromEntries(campos.map((c) => [c.clave, String(ficha[c.clave] ?? "")]))}
      convertir={(v) => ({ p_empleado_id: ficha["id"], p_datos: v })}
      alCerrar={alCerrar}
    />
  );
}
