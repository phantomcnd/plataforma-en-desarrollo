import { Formulario } from "@/compartido/componentes/Formulario";
import type { Fila } from "@/compartido/datos/rpc";
import { textos } from "@/compartido/textos/textos";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { valor } from "@/compartido/utilidades/valor";
import { hoyEcuador } from "@/compartido/utilidades/fecha";

/**
 * El saldo de vacaciones se calcula solo (2,5 días al terminar cada mes, decisión del dueño 23/11/2026).
 * Lo único que se registra a mano es una corrección, que suma o resta días con su motivo: por ejemplo,
 * los días que la persona traía de años anteriores.
 */
export function AjusteSaldo({ ficha, alCerrar }: { ficha: Fila; alCerrar: () => void }) {
  return (
    <Formulario
      titulo={textos.comun.correccion}
      campos={[
        {
          clave: "dias",
          tipo: "number",
          negativo: true,
          titulo: textos.panel.correccionDias,
          ayuda: textos.panel.correccionAyuda,
        },
        { clave: "motivo", tipo: "area", placeholder: textos.panel.correccionEjemplo },
      ]}
      nombre="registrar_ajuste_saldo"
      exito={interpolar(textos.hecho.saldo, { nombre: valor(ficha["nombres"]) })}
      convertir={(v) => ({
        p_empleado_id: ficha["id"],
        p_tipo: "correccion",
        p_dias: Number(v["dias"]),
        p_fecha_corte: hoyEcuador(),
        p_motivo: v["motivo"],
      })}
      alCerrar={alCerrar}
    />
  );
}
