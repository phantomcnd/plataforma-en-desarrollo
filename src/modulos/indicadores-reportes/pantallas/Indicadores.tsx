import { useState } from "react";
import { BarraFiltros } from "@/compartido/componentes/BarraFiltros";
import { useSearch } from "@tanstack/react-router";
import { Pagina } from "@/compartido/componentes/Pagina";
import { CampoSuelto } from "@/compartido/componentes/CampoSuelto";
import { Pestanas } from "@/compartido/componentes/Pestanas";
import { SelectNativo } from "@/components/ui/select-nativo";
import { Input } from "@/components/ui/input";
import { textos } from "@/compartido/textos/textos";
import { tablero } from "@/compartido/textos/tablero";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import { TODAS, type Lista } from "@/compartido/datos/rpc";
import { esGestion, rolesDe } from "@/compartido/utilidades/permisos";
import { Tablero } from "../componentes/Tablero";
import { Listados } from "../componentes/Listados";

type Vista = keyof typeof tablero.vistas;

/**
 * «Indicadores y reportes»: los filtros (fechas y departamento) en una sola fila arriba; debajo, el resumen
 * con gráficos o los listados para descargar (decisión del dueño, 23/11/2026: menos amontonado y más detalle).
 */
export function Indicadores() {
  const { pestana } = useSearch({ from: "/_authenticated/indicadores-reportes" });
  const hoy = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Guayaquil" }).format(
    new Date(),
  );
  const [desde, setDesde] = useState(hoy.slice(0, 7) + "-01");
  const [hasta, setHasta] = useState(hoy);
  const [departamento, setDepartamento] = useState("");
  const [vista, setVista] = useState<Vista>(pestana === "reportes" ? "listados" : "resumen");
  const rol = useResumen().data?.rol;
  const departamentos = useConsulta<Lista>(
    "listar_catalogo",
    { p_catalogo: "departamentos", p_limite: TODAS },
    esGestion(rol),
  );
  const rangoValido = Boolean(desde && hasta && desde <= hasta);
  const elegido = departamentos.data?.filas.find((f) => String(f["id"]) === departamento);
  const nombreDepartamento = elegido ? String(elegido["nombre"]) : undefined;
  return (
    <Pagina
      titulo={textos.titulos.indicadores}
      subtitulo={textos.subtitulos.indicadores}
      roles={rolesDe("/indicadores-reportes")}
    >
      <BarraFiltros>
        <CampoSuelto etiqueta={textos.campos.fecha_desde}>
          <Input type="date" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} />
        </CampoSuelto>
        <CampoSuelto etiqueta={textos.campos.fecha_hasta}>
          <Input type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} />
        </CampoSuelto>
        {esGestion(rol) && vista === "resumen" && (
          <CampoSuelto etiqueta={textos.asistencia.departamento}>
            <SelectNativo value={departamento} onChange={(e) => setDepartamento(e.target.value)}>
              <option value="">{textos.asistencia.todosDepartamentos}</option>
              {(departamentos.data?.filas ?? [])
                .filter((f) => f["activo"])
                .map((f) => (
                  <option key={String(f["id"])} value={String(f["id"])}>
                    {String(f["nombre"])}
                  </option>
                ))}
            </SelectNativo>
          </CampoSuelto>
        )}
      </BarraFiltros>
      <Pestanas
        opciones={Object.entries(tablero.vistas).map(([k, v]) => ({
          valor: k as Vista,
          titulo: v,
        }))}
        valor={vista}
        alCambiar={setVista}
      />
      {!rangoValido ? (
        <p role="alert">{textos.asistencia.rangoInvalido}</p>
      ) : vista === "resumen" ? (
        <Tablero
          desde={desde}
          hasta={hasta}
          departamento={departamento}
          nombreDepartamento={nombreDepartamento}
        />
      ) : (
        <Listados desde={desde} hasta={hasta} />
      )}
    </Pagina>
  );
}
