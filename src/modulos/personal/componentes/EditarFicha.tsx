import { toast } from "sonner";
import { Formulario } from "@/compartido/componentes/Formulario";
import { textos } from "@/compartido/textos/textos";
import { interpolar } from "@/compartido/utilidades/plantilla";
import type { Fila } from "@/compartido/datos/rpc";
import { useCrearAcceso } from "../datos/acceso";
import { useCamposFicha } from "./useCamposFicha";
export function EditarFicha({ ficha, alCerrar }: { ficha: Fila; alCerrar: () => void }) {
  // Toda persona activa debe tener acceso: si todavía no tiene cuenta, guardar su ficha también se la crea.
  const sinAcceso = Boolean(ficha["activo"]) && !ficha["usuario_id"];
  const campos = useCamposFicha(sinAcceso, Boolean(ficha["usuario_id"]));
  const crearAcceso = useCrearAcceso();
  const guardarYDarAcceso = async (datos: Record<string, unknown>) => {
    const p = (datos["p_datos"] ?? {}) as Record<string, string>;
    const r = await crearAcceso({ empleadoId: String(ficha["id"]), datos: p });
    toast.success(interpolar(textos.hecho.personaConAcceso, { nombre: p["nombres"] ?? "" }));
    return r;
  };
  return (
    <Formulario
      titulo={textos.comun.editarFicha}
      campos={campos}
      nombre="guardar_funcionario"
      inicial={Object.fromEntries(campos.map((c) => [c.clave, String(ficha[c.clave] ?? "")]))}
      convertir={(v) => ({ p_empleado_id: ficha["id"], p_datos: v })}
      ejecutar={sinAcceso ? guardarYDarAcceso : undefined}
      alCerrar={alCerrar}
    />
  );
}
