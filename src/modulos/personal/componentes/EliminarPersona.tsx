import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Formulario } from "@/compartido/componentes/Formulario";
import { ErrorServidor, type Fila } from "@/compartido/datos/rpc";
import { invalidaciones } from "@/compartido/datos/invalidaciones";
import { textos } from "@/compartido/textos/textos";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { valor } from "@/compartido/utilidades/valor";
import { eliminarPersona } from "../datos/eliminar.functions";
/** Confirmación para eliminar a una persona creada por error (solo Administrador). */
export function EliminarPersona({
  ficha,
  alCerrar,
  alEliminar,
}: {
  ficha: Fila;
  alCerrar: () => void;
  alEliminar?: () => void;
}) {
  const navegar = useNavigate();
  const qc = useQueryClient();
  const llamar = useServerFn(eliminarPersona);
  const nombre = valor(ficha["nombres"]);
  const eliminar = async (datos: Record<string, unknown>) => {
    const r = await llamar({
      data: { empleadoId: String(ficha["id"]), motivo: String(datos["p_motivo"]) },
    });
    if (r.error) throw new ErrorServidor(r.error, r.detalles);
    const claves = [...(invalidaciones["guardar_funcionario"] ?? []), "listar_cuentas"];
    await Promise.all(claves.map((k) => qc.invalidateQueries({ queryKey: [k] })));
    // Si la ficha se borró pero la cuenta de acceso no, no se anuncia un éxito completo.
    if (r.cuentaQuedo) toast.warning(interpolar(textos.hecho.eliminadaCuentaQuedo, { nombre }));
    else toast.success(interpolar(textos.hecho.eliminada, { nombre }));
    if (alEliminar) alEliminar();
    else await navegar({ to: "/personal" });
    return r;
  };
  return (
    <Formulario
      titulo={interpolar(textos.panel.eliminarTitulo, { nombre })}
      campos={[{ clave: "motivo", tipo: "area" }]}
      nombre="eliminar_funcionario"
      etiquetaEnviar={textos.panel.eliminarSi}
      resumen={<p className="text-muted-foreground">{textos.panel.eliminarAviso}</p>}
      convertir={(v) => ({ p_empleado_id: ficha["id"], p_motivo: v["motivo"] })}
      ejecutar={eliminar}
      alGuardar={() => undefined}
      alCerrar={alCerrar}
    />
  );
}
