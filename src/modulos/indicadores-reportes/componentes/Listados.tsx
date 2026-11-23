import { useState } from "react";
import { Download, FileText } from "lucide-react";
import { useConsulta } from "@/compartido/datos/consultas";
import type { Fila, Lista, NombreRpc } from "@/compartido/datos/rpc";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Pestanas } from "@/compartido/componentes/Pestanas";
import { Button } from "@/components/ui/button";
import { textos } from "@/compartido/textos/textos";
import { exportarExcel, exportarPDF } from "@/compartido/datos/exportar";
import { llamarRpc, POR_PAGINA, TODAS } from "@/compartido/datos/rpc";
import { errorAmigable } from "@/compartido/utilidades/errores";

const nombresReporte: Record<string, string> = {
  reporte_nomina: textos.titulos.personal,
  reporte_asistencia: textos.titulos.asistencia,
  reporte_indicadores: textos.asistencia.indicadoresPorFuncionario,
  reporte_solicitudes: textos.titulos.solicitudes,
  reporte_novedades: textos.titulos.novedades,
};
type Reporte = keyof typeof nombresReporte & NombreRpc;

/** Los listados de siempre (personal, asistencia, indicadores por persona, solicitudes, novedades) con su descarga. */
export function Listados({ desde, hasta }: { desde: string; hasta: string }) {
  const [reporte, setReporte] = useState<Reporte>("reporte_nomina");
  const [pagina, setPagina] = useState(1);
  const [error, setError] = useState("");
  const [descargando, setDescargando] = useState(false);
  const conFechas = reporte === "reporte_asistencia" || reporte === "reporte_indicadores";
  const r = useConsulta<Lista>(reporte, {
    ...(conFechas ? { p_desde: desde, p_hasta: hasta } : {}),
    p_desplazamiento: (pagina - 1) * POR_PAGINA,
  });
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
  return (
    <div>
      <Pestanas
        opciones={Object.entries(nombresReporte).map(([k, v]) => ({
          valor: k as Reporte,
          titulo: v,
        }))}
        valor={reporte}
        alCambiar={(k) => {
          setReporte(k);
          setPagina(1);
        }}
        className="mb-4"
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <Button disabled={descargando} onClick={() => descargar(false)}>
          <Download aria-hidden="true" />
          {textos.comun.excel}
        </Button>
        <Button disabled={descargando} variant="outline" onClick={() => descargar(true)}>
          <FileText aria-hidden="true" />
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
    </div>
  );
}
