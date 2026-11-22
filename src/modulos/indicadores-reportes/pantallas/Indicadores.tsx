import { Pagina } from "@/compartido/componentes/Pagina";
import { CampoSuelto } from "@/compartido/componentes/CampoSuelto";
import { textos, etiqueta } from "@/compartido/textos/textos";
import { useState } from "react";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import { SelectNativo } from "@/components/ui/select-nativo";
import type { Fila, Lista, NombreRpc } from "@/compartido/datos/rpc";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { valor } from "@/compartido/utilidades/valor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { exportarExcel, exportarPDF } from "@/compartido/datos/exportar";
import { llamarRpc, POR_PAGINA, TODAS } from "@/compartido/datos/rpc";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { Activity } from "lucide-react";
import { esGestion, rolesDe } from "@/compartido/utilidades/permisos";
const nombresReporte: Record<string, string> = {
  reporte_nomina: textos.titulos.personal,
  reporte_asistencia: textos.titulos.asistencia,
  reporte_indicadores: textos.asistencia.indicadoresPorFuncionario,
  reporte_solicitudes: textos.titulos.solicitudes,
  reporte_novedades: textos.titulos.novedades,
};
export function Indicadores() {
  const fecha = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Guayaquil",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [desde, setDesde] = useState(fecha.slice(0, 7) + "-01");
  const [hasta, setHasta] = useState(fecha);
  const [reporte, setReporte] = useState<NombreRpc>("reporte_nomina");
  const [departamento, setDepartamento] = useState("");
  const rol = useResumen().data?.rol;
  const departamentos = useConsulta<Lista>(
    "listar_catalogo",
    { p_catalogo: "departamentos", p_limite: TODAS },
    esGestion(rol),
  );
  const conFechas = reporte === "reporte_asistencia" || reporte === "reporte_indicadores";
  const [pagina, setPagina] = useState(1);
  const [error, setError] = useState("");
  const [descargando, setDescargando] = useState(false);
  const descargar = async (pdf: boolean) => {
    setDescargando(true);
    setError("");
    try {
      const filas: Fila[] = [];
      for (let offset = 0; ; offset += 5000) {
        const lote = await llamarRpc<Lista>(reporte, {
          p_limite: TODAS,
          p_desplazamiento: offset,
          ...(conFechas ? { p_desde: desde, p_hasta: hasta } : {}),
        });
        filas.push(...lote.filas);
        if (filas.length >= lote.total || !lote.filas.length) break;
      }
      await (pdf ? exportarPDF : exportarExcel)(
        filas,
        nombresReporte[reporte] ?? textos.titulos.indicadores,
      );
    } catch (e) {
      setError(errorAmigable(e));
    } finally {
      setDescargando(false);
    }
  };
  const q = useConsulta<Fila>("indicadores", {
    p_desde: desde,
    p_hasta: hasta,
    ...(departamento ? { p_departamento_id: departamento } : {}),
  });
  const r = useConsulta<Lista>(
    reporte,
    conFechas
      ? { p_desde: desde, p_hasta: hasta, p_desplazamiento: (pagina - 1) * POR_PAGINA }
      : { p_desplazamiento: (pagina - 1) * POR_PAGINA },
  );
  return (
    <Pagina
      titulo={textos.titulos.indicadores}
      subtitulo={textos.subtitulos.indicadores}
      roles={rolesDe("/indicadores-reportes")}
    >
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <CampoSuelto etiqueta={textos.campos.fecha_desde}>
          <Input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
        </CampoSuelto>
        <CampoSuelto etiqueta={textos.campos.fecha_hasta}>
          <Input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </CampoSuelto>
        {esGestion(rol) && (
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
      </div>
      {q.error && <p role="alert">{errorAmigable(q.error)}</p>}
      <dl className="mb-8 grid gap-5 md:grid-cols-3">
        {Object.entries(q.data ?? {}).map(([k, v]) => (
          <div key={k} className="min-w-0 rounded-lg border border-border bg-card p-4 shadow-panel">
            <span className="mb-3 flex size-10 items-center justify-center rounded-lg bg-electric/10 text-electric">
              <Activity aria-hidden="true" className="size-5" />
            </span>
            <dt className="text-base font-medium text-muted-foreground">{etiqueta(k)}</dt>
            <dd className="mt-1 break-words font-display text-3xl font-extrabold">{valor(v)}</dd>
          </div>
        ))}
      </dl>
      <div className="mb-5 flex flex-wrap gap-3">
        {(
          [
            "reporte_nomina",
            "reporte_asistencia",
            "reporte_indicadores",
            "reporte_solicitudes",
            "reporte_novedades",
          ] as NombreRpc[]
        ).map((n) => (
          <Button
            key={n}
            variant={n === reporte ? "default" : "outline"}
            aria-pressed={n === reporte}
            onClick={() => {
              setReporte(n);
              setPagina(1);
            }}
          >
            {nombresReporte[n]}
          </Button>
        ))}
      </div>
      <div className="mb-5 flex gap-3">
        <Button disabled={descargando} onClick={() => descargar(false)}>
          {textos.comun.excel}
        </Button>
        <Button disabled={descargando} variant="outline" onClick={() => descargar(true)}>
          {textos.comun.pdf}
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
      <TablaDatos
        consulta={r}
        columnas={Object.keys(r.data?.filas[0] ?? {})}
        pagina={pagina}
        alPagina={setPagina}
      />
    </Pagina>
  );
}
