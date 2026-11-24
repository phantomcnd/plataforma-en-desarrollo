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
import { FiltrosListados, type FiltrosListado, type Reporte } from "./FiltrosListados";

const nombresReporte: Record<Reporte, string> = {
  reporte_nomina: textos.titulos.personal,
  reporte_asistencia: textos.titulos.asistencia,
  reporte_indicadores: textos.asistencia.indicadoresPorFuncionario,
  reporte_solicitudes: textos.titulos.solicitudes,
  reporte_novedades: textos.titulos.novedades,
};
const hoy = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Guayaquil" }).format(new Date());
const inicioMes = `${hoy.slice(0, 7)}-01`;
const filtrosIniciales = (): FiltrosListado => ({
  departamento: "",
  empleado: "",
  desde: inicioMes,
  hasta: hoy,
  estadoNomina: "",
  tipoPersonal: "",
  cargo: "",
  regimen: "",
  horario: "",
  ingresoDesde: "",
  ingresoHasta: "",
  soloNovedades: false,
  justificado: "",
  estadoSolicitud: "",
  tipoSolicitud: "",
  tipoPermiso: "",
  tipoNovedad: "",
  estadoNovedad: "",
});
const fechaRangoValida = (desde: string, hasta: string) => {
  if (!desde || !hasta || desde > hasta) return false;
  return (Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86400000 <= 366;
};
const limitesFechaValidos = (desde: string, hasta: string) => {
  if (!desde || !hasta) return true;
  return (
    desde <= hasta &&
    (Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86400000 <= 366
  );
};

/** Los listados y las descargas usan exactamente los mismos filtros de servidor. */
export function Listados() {
  const [reporte, setReporte] = useState<Reporte>("reporte_nomina");
  const [filtros, setFiltros] = useState<FiltrosListado>(filtrosIniciales);
  const [pagina, setPagina] = useState(1);
  const [error, setError] = useState("");
  const [descargando, setDescargando] = useState(false);
  const conFechas = reporte !== "reporte_nomina";
  const rangoValido = conFechas
    ? fechaRangoValida(filtros.desde, filtros.hasta)
    : limitesFechaValidos(filtros.ingresoDesde, filtros.ingresoHasta);

  const argumentos = (limite: number, desplazamiento: number): Record<string, unknown> => {
    const comunes = {
      p_departamento_id: filtros.departamento || null,
      p_empleado_id: filtros.empleado || null,
    };
    const paginado = { p_limite: limite, p_desplazamiento: desplazamiento };
    switch (reporte) {
      case "reporte_nomina":
        return {
          ...comunes,
          p_estado: filtros.estadoNomina || null,
          p_tipo_personal: filtros.tipoPersonal || null,
          p_cargo: filtros.cargo || null,
          p_regimen_id: filtros.regimen || null,
          p_horario_id: filtros.horario || null,
          p_ingreso_desde: filtros.ingresoDesde || null,
          p_ingreso_hasta: filtros.ingresoHasta || null,
          ...paginado,
        };
      case "reporte_asistencia":
        return {
          ...comunes,
          p_desde: filtros.desde,
          p_hasta: filtros.hasta,
          p_solo_novedades: filtros.soloNovedades,
          p_justificado: filtros.justificado || null,
          ...paginado,
        };
      case "reporte_indicadores":
        return { ...comunes, p_desde: filtros.desde, p_hasta: filtros.hasta, ...paginado };
      case "reporte_solicitudes":
        return {
          ...comunes,
          p_desde: filtros.desde,
          p_hasta: filtros.hasta,
          p_estado: filtros.estadoSolicitud || null,
          p_tipo: filtros.tipoSolicitud || null,
          p_tipo_permiso_id: filtros.tipoPermiso || null,
          ...paginado,
        };
      case "reporte_novedades":
        return {
          ...comunes,
          p_desde: filtros.desde,
          p_hasta: filtros.hasta,
          p_tipo_novedad_id: filtros.tipoNovedad || null,
          p_estado: filtros.estadoNovedad || null,
          ...paginado,
        };
    }
  };
  const consulta = useConsulta<Lista>(
    reporte,
    argumentos(POR_PAGINA, (pagina - 1) * POR_PAGINA),
    rangoValido,
  );
  const cambiarFiltro = (campo: keyof FiltrosListado, valor: string | boolean) => {
    setFiltros(
      (anteriores) =>
        ({
          ...anteriores,
          [campo]: valor,
          ...(campo === "departamento" ? { empleado: "" } : {}),
          ...(campo === "tipoSolicitud" && !String(valor).startsWith("permiso_")
            ? { tipoPermiso: "" }
            : {}),
        }) as FiltrosListado,
    );
    setPagina(1);
  };
  const cambiarReporte = (nuevo: Reporte) => {
    setReporte(nuevo);
    setPagina(1);
    setError("");
  };
  const limpiarFiltros = () => {
    setFiltros(filtrosIniciales());
    setPagina(1);
  };
  const descargar = async (pdf: boolean) => {
    if (!rangoValido) {
      setError(textos.asistencia.rangoInvalido);
      return;
    }
    setDescargando(true);
    setError("");
    try {
      const filas: Fila[] = [];
      for (let offset = 0; ; offset += TODAS) {
        const lote = await llamarRpc<Lista>(reporte, argumentos(TODAS, offset));
        filas.push(...lote.filas);
        if (filas.length >= lote.total || !lote.filas.length) break;
      }
      await (pdf ? exportarPDF : exportarExcel)(filas, nombresReporte[reporte]);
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
        alCambiar={cambiarReporte}
        className="mb-4"
      />
      <FiltrosListados
        reporte={reporte}
        filtros={filtros}
        alCambiar={cambiarFiltro}
        alLimpiar={limpiarFiltros}
      />
      <div className="my-4 flex flex-wrap gap-3">
        <Button disabled={descargando || !rangoValido} onClick={() => descargar(false)}>
          <Download aria-hidden="true" />
          {textos.comun.excel}
        </Button>
        <Button
          disabled={descargando || !rangoValido}
          variant="outline"
          onClick={() => descargar(true)}
        >
          <FileText aria-hidden="true" />
          {textos.comun.pdf}
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!rangoValido ? (
        <p role="alert">{textos.asistencia.rangoInvalido}</p>
      ) : (
        <TablaDatos
          consulta={consulta}
          columnas={Object.keys(consulta.data?.filas[0] ?? {})}
          pagina={pagina}
          alPagina={setPagina}
        />
      )}
    </div>
  );
}
