import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import type { Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { textos, etiqueta } from "@/compartido/textos/textos";
import { ahoraEcuador } from "@/compartido/utilidades/fecha";
import { AsistenciaDias } from "../componentes/AsistenciaDias";
import { Pestanas } from "@/compartido/componentes/Pestanas";
import { Ban, FileSpreadsheet } from "lucide-react";
import { POR_PAGINA, TODAS } from "@/compartido/datos/rpc";
import { rolesDe } from "@/compartido/utilidades/permisos";

export function Asistencia({ propia = false }: { propia?: boolean }) {
  const [vista, setVista] = useState<"dias" | "timbres">("dias");
  const [pagina, setPagina] = useState(1);
  const [ejemplo, setEjemplo] = useState(false);
  const [manual, setManual] = useState(false);
  const [anular, setAnular] = useState("");
  const resumen = useResumen();
  const esAdmin = resumen.data?.rol === "administrador";
  const esJefe = resumen.data?.rol === "jefe";
  const sinFicha = propia && !resumen.data?.funcionario_id;
  const q = useConsulta<Lista>(
    "listar_timbres",
    {
      p_empleado_id: propia ? resumen.data?.funcionario_id : null,
      p_desplazamiento: (pagina - 1) * POR_PAGINA,
      p_mostrar_ejemplo: ejemplo,
    },
    vista === "timbres" && (!propia || Boolean(resumen.data?.funcionario_id)),
  );
  const personas = useConsulta<Lista>(
    "listar_personal",
    { p_limite: TODAS },
    manual && !propia && !esJefe,
  );
  const campos: Campo[] = [
    {
      clave: "empleado_id",
      opciones:
        personas.data?.filas.map((f) => ({
          valor: String(f["id"]),
          titulo: String(f["nombres"]),
        })) ?? [],
    },
    { clave: "momento", tipo: "datetime-local", maximo: ahoraEcuador() },
    {
      clave: "tipo",
      opciones: ["entrada", "salida_almuerzo", "regreso_almuerzo", "salida"].map((x) => ({
        valor: x,
        titulo: etiqueta(x),
      })),
    },
    { clave: "motivo", tipo: "area" },
  ];
  const elegir = (v: "dias" | "timbres") => {
    setVista(v);
    setPagina(1);
  };
  return (
    <Pagina
      titulo={propia ? textos.titulos.miAsistencia : textos.titulos.asistencia}
      subtitulo={propia ? textos.subtitulos.miAsistencia : textos.subtitulos.asistencia}
      roles={propia ? undefined : rolesDe("/asistencia")}
      accion={
        !propia &&
        !esJefe &&
        vista === "timbres" && (
          <Button onClick={() => setManual(true)}>{textos.comun.timbre}</Button>
        )
      }
    >
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Pestanas
          className=""
          opciones={[
            { valor: "dias" as const, titulo: textos.asistencia.verAsistencia },
            { valor: "timbres" as const, titulo: textos.asistencia.verTimbres },
          ]}
          valor={vista}
          alCambiar={elegir}
        />
        {vista === "timbres" && !propia && !esJefe && (
          <Button asChild variant="suave">
            <Link to="/asistencia/importar">
              <FileSpreadsheet aria-hidden="true" />
              {textos.importacion.timbres}
            </Link>
          </Button>
        )}
        {vista === "timbres" && esAdmin && !propia && (
          <label>
            <input
              type="checkbox"
              checked={ejemplo}
              onChange={(e) => setEjemplo(e.target.checked)}
            />
            {textos.comun.ejemplo}
          </label>
        )}
      </div>
      {sinFicha ? (
        <p>{textos.sistema.cuentaSinFicha}</p>
      ) : vista === "dias" ? (
        <AsistenciaDias propia={propia} />
      ) : (
        <TablaDatos
          consulta={q}
          columnas={["fecha", "codigo", "nombres", "momento", "tipo", "origen", "anulado"]}
          pagina={pagina}
          alPagina={setPagina}
          accion={
            !propia && !esJefe
              ? (f) => (
                  <Button
                    variant="peligro"
                    disabled={Boolean(f["anulado"])}
                    onClick={() => setAnular(String(f["id"]))}
                  >
                    <Ban aria-hidden="true" />
                    {textos.acciones.anular}
                  </Button>
                )
              : undefined
          }
        />
      )}
      {manual && (
        <Formulario
          titulo={textos.comun.timbre}
          campos={campos}
          nombre="registrar_timbre_manual"
          convertir={(v) => ({
            p_empleado_id: v["empleado_id"],
            p_momento: v["momento"] + "-05:00",
            p_tipo: v["tipo"],
            p_motivo: v["motivo"],
          })}
          alCerrar={() => setManual(false)}
        />
      )}
      {anular && (
        <Formulario
          titulo={textos.acciones.anular}
          campos={[{ clave: "motivo", tipo: "area" }]}
          nombre="anular_timbre"
          exito={textos.hecho.timbreAnulado}
          convertir={(v) => ({ p_timbre_id: anular, p_motivo: v["motivo"] })}
          alCerrar={() => setAnular("")}
        />
      )}
    </Pagina>
  );
}
