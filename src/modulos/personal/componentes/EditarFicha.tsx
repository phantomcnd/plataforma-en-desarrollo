import { Formulario } from "@/compartido/componentes/Formulario";
import { textos } from "@/compartido/textos/textos";
import type { Fila } from "@/compartido/datos/rpc";
import { useCamposFicha } from "./useCamposFicha";
export function EditarFicha({ ficha, alCerrar }: { ficha: Fila; alCerrar: () => void }) {
  const campos = useCamposFicha();
  return (
    <Formulario
      titulo={textos.comun.editarFicha}
      campos={campos}
      nombre="guardar_funcionario"
      inicial={Object.fromEntries(campos.map((c) => [c.clave, String(ficha[c.clave] ?? "")]))}
      convertir={(v) => ({ p_empleado_id: ficha["id"], p_datos: v })}
      alCerrar={alCerrar}
    />
  );
}
