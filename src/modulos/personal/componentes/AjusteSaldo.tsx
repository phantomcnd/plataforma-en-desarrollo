import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import type { Fila } from "@/compartido/datos/rpc";
import { textos } from "@/compartido/textos/textos";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { valor } from "@/compartido/utilidades/valor";
import { hoyEcuador } from "@/compartido/utilidades/fecha";

/**
 * Saldo de vacaciones de una persona: el saldo inicial se registra una sola vez (con su fecha de corte);
 * después solo se hacen correcciones, que suman o restan días.
 */
export function AjusteSaldo({
  ficha,
  correccion,
  alCerrar,
}: {
  ficha: Fila;
  correccion: boolean;
  alCerrar: () => void;
}) {
  const campos: Campo[] = correccion
    ? [
        {
          clave: "dias",
          tipo: "number",
          negativo: true,
          titulo: textos.panel.correccionDias,
          ayuda: textos.panel.correccionAyuda,
        },
        { clave: "motivo", tipo: "area" },
      ]
    : [
        { clave: "dias", tipo: "number" },
        {
          clave: "fecha_corte",
          tipo: "date",
          minimo: typeof ficha["fecha_ingreso"] === "string" ? ficha["fecha_ingreso"] : undefined,
          maximo: hoyEcuador(),
        },
        { clave: "motivo", tipo: "area" },
      ];
  return (
    <Formulario
      titulo={correccion ? textos.comun.correccion : textos.comun.ajuste}
      campos={campos}
      nombre="registrar_ajuste_saldo"
      exito={interpolar(textos.hecho.saldo, { nombre: valor(ficha["nombres"]) })}
      convertir={(v) => ({
        p_empleado_id: ficha["id"],
        p_tipo: correccion ? "correccion" : "inicial",
        p_dias: Number(v["dias"]),
        p_fecha_corte: correccion ? hoyEcuador() : v["fecha_corte"],
        p_motivo: v["motivo"],
      })}
      alCerrar={alCerrar}
    />
  );
}
