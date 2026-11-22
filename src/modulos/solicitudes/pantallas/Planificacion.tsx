import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import type { Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { textos } from "@/compartido/textos/textos";
import { camposPersona } from "@/compartido/utilidades/campoPersona";
export function Planificacion() {
  const [pagina, setPagina] = useState(1);
  const [abierto, setAbierto] = useState(false);
  const resumen = useResumen();
  const q = useConsulta<Lista>("listar_planificacion", {
    p_propias: !["administrador", "talento_humano"].includes(resumen.data?.rol ?? ""),
    p_desplazamiento: (pagina - 1) * 25,
  });
  const esTH = ["administrador", "talento_humano"].includes(resumen.data?.rol ?? "");
  const personas = useConsulta<Lista>("listar_personal", { p_limite: 5000 }, esTH);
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
      ),
    );
  return (
    <Pagina
      titulo={textos.titulos.planificacion}
      subtitulo={textos.subtitulos.planificacion}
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
