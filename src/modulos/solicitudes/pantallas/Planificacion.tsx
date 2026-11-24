import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import { esGestion, listaSolicitudes } from "@/compartido/utilidades/permisos";
import type { Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { Palmtree } from "lucide-react";
import { textos } from "@/compartido/textos/textos";
import { camposPersona } from "@/compartido/utilidades/campoPersona";
import { POR_PAGINA, TODAS } from "@/compartido/datos/rpc";
export function Planificacion() {
  const [pagina, setPagina] = useState(1);
  const [abierto, setAbierto] = useState(false);
  const resumen = useResumen();
  const q = useConsulta<Lista>("listar_planificacion", {
    p_propias: !esGestion(resumen.data?.rol),
    p_desplazamiento: (pagina - 1) * POR_PAGINA,
  });
  const esTH = esGestion(resumen.data?.rol);
  const personas = useConsulta<Lista>("listar_personal", { p_limite: TODAS }, esTH);
  const campos: Campo[] = [
    { clave: "fecha_desde", tipo: "date" },
    { clave: "fecha_hasta", tipo: "date" },
    { clave: "nota", tipo: "area", opcional: true },
  ];
  if (esTH)
    campos.unshift(
      ...camposPersona(
        resumen.data?.funcionario_id ?? undefined,
        personas.data?.filas.map((f) => ({
          valor: String(f["id"]),
          titulo: String(f["nombres"]),
        })) ?? [],
        {
          cargando: personas.isPending,
          fallo: personas.isError,
          reintentar: () => void personas.refetch(),
        },
      ),
    );
  return (
    <Pagina
      titulo={textos.titulos.planificacion}
      subtitulo={textos.subtitulos.planificacion}
      volver={listaSolicitudes(resumen.data?.rol, !esTH)}
      accion={<Button onClick={() => setAbierto(true)}>{textos.comun.planificar}</Button>}
    >
      <TablaDatos
        consulta={q}
        columnas={["nombres", "fecha_desde", "fecha_hasta", "estado", "nota"]}
        pagina={pagina}
        alPagina={setPagina}
        accion={(f) => (
          <Button asChild variant="outline">
            <Link
              to="/mis-solicitudes/nueva/$tipo"
              params={{ tipo: "vacaciones" }}
              search={{ fecha: String(f["fecha_desde"]), hasta: String(f["fecha_hasta"]) }}
            >
              <Palmtree aria-hidden="true" />
              {textos.tandaFinal.pedirPlan}
            </Link>
          </Button>
        )}
      />
      {abierto && (
        <Formulario
          titulo={textos.comun.planificar}
          campos={campos}
          nombre="guardar_planificacion"
          convertir={(v) => ({
            p_fecha_desde: v["fecha_desde"],
            p_fecha_hasta: v["fecha_hasta"],
            p_empleado_id: v["empleado_id"] || null,
            p_nota: v["nota"] || null,
          })}
          alCerrar={() => setAbierto(false)}
        />
      )}
    </Pagina>
  );
}
