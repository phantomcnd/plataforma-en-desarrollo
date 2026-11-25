import { useState } from "react";
import { BarraFiltros } from "@/compartido/componentes/BarraFiltros";
import { Link } from "@tanstack/react-router";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import type { Fila, Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { CampoSuelto } from "@/compartido/componentes/CampoSuelto";
import { SelectNativo } from "@/components/ui/select-nativo";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Formulario } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { Building2, CalendarRange, Check, Eye, FileText, X } from "lucide-react";
import { textos, etiqueta } from "@/compartido/textos/textos";
import { Estado } from "@/compartido/componentes/Estado";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { valor } from "@/compartido/utilidades/valor";
import {
  mensajeAprobacion,
  consecuenciaAprobar,
  presentarSolicitud,
} from "@/compartido/utilidades/solicitud";
import { POR_PAGINA } from "@/compartido/datos/rpc";
import { esGestion, rolesDe } from "@/compartido/utilidades/permisos";

const tiposSolicitud = ["vacaciones", "permiso_personal", "permiso_institucional", "justificacion"];

export function Solicitudes({
  propias = false,
  bandeja = false,
}: {
  propias?: boolean;
  bandeja?: boolean;
}) {
  const [pagina, setPagina] = useState(1);
  const [estado, setEstado] = useState("");
  const [tipo, setTipo] = useState("");
  const [ejemplo, setEjemplo] = useState(false);
  const [decision, setDecision] = useState<{ fila: Fila; accion: "aprobar" | "rechazar" }>();
  const resumen = useResumen();
  const rol = resumen.data?.rol;
  const puedeAbrirBandeja =
    Boolean(rol && rolesDe("/por-aprobar").includes(rol)) ||
    Boolean(resumen.data?.puede_aprobar_jefes);
  const esAdmin = rol === "administrador";
  const esTH = esGestion(rol);
  const [suplencia, setSuplencia] = useState(false);
  const q = useConsulta<Lista>(
    bandeja ? "bandeja_aprobacion" : "listar_solicitudes",
    bandeja
      ? { p_desplazamiento: (pagina - 1) * POR_PAGINA, p_incluir_suplencia: suplencia }
      : {
          p_propias: propias,
          p_estado: estado || null,
          p_tipo: tipo || null,
          p_desplazamiento: (pagina - 1) * POR_PAGINA,
          p_mostrar_ejemplo: ejemplo,
        },
    !bandeja || puedeAbrirBandeja,
  );
  // Lo que se muestra: nombre del permiso, desde y hasta con hora y duración en palabras.
  const lista = {
    data: q.data && { ...q.data, filas: q.data.filas.map(presentarSolicitud) },
    isPending: q.isPending,
    error: q.error,
    refetch: q.refetch,
  };
  const hayFiltros = !bandeja && Boolean(estado || tipo);
  const nombre = decision ? valor(decision.fila["nombres"]) : "";
  const esSuplente = Boolean(decision && esTH && decision.fila["soy_aprobador_designado"] !== true);
  const consecuencia = decision ? consecuenciaAprobar(decision.fila, esSuplente) : "";
  return (
    <Pagina
      titulo={
        bandeja
          ? textos.titulos.aprobaciones
          : propias
            ? textos.titulos.propias
            : textos.titulos.solicitudes
      }
      subtitulo={
        bandeja
          ? resumen.data?.puede_aprobar_jefes && rol === "funcionario"
            ? textos.subtitulos.aprobadorJefes
            : textos.subtitulos.aprobaciones
          : propias
            ? textos.subtitulos.propias
            : textos.subtitulos.solicitudes
      }
      roles={bandeja ? rolesDe("/por-aprobar") : propias ? undefined : rolesDe("/solicitudes")}
      aprobadorJefes={bandeja}
      accion={
        !bandeja && (
          <>
            <Button asChild>
              <Link to="/mis-solicitudes/nueva/$tipo" params={{ tipo: "vacaciones" }}>
                {textos.inicio.vacaciones}
              </Link>
            </Button>
            <Button asChild variant="suave">
              <Link to="/mis-solicitudes/nueva/$tipo" params={{ tipo: "permiso_personal" }}>
                <FileText aria-hidden="true" />
                {textos.inicio.permiso}
              </Link>
            </Button>
            <Button asChild variant="suave">
              <Link to="/mis-solicitudes/nueva/$tipo" params={{ tipo: "permiso_institucional" }}>
                <Building2 aria-hidden="true" />
                {textos.tandaFinal.permisoInstitucional}
              </Link>
            </Button>
            <Button asChild variant="suave">
              <Link to="/mis-solicitudes/planificacion">
                <CalendarRange aria-hidden="true" />
                {textos.titulos.planificacion}
              </Link>
            </Button>
          </>
        )
      }
    >
      {(!bandeja || esTH) && (
        <BarraFiltros>
          {!bandeja ? (
            <>
              <CampoSuelto etiqueta={textos.campos.estado}>
                <SelectNativo
                  value={estado}
                  onChange={(e) => {
                    setEstado(e.target.value);
                    setPagina(1);
                  }}
                >
                  <option value="">{textos.panel.filtroEstado}</option>
                  {Object.entries(textos.estados)
                    .slice(0, 5)
                    .map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                </SelectNativo>
              </CampoSuelto>
              <CampoSuelto etiqueta={textos.campos.tipo}>
                <SelectNativo
                  value={tipo}
                  onChange={(e) => {
                    setTipo(e.target.value);
                    setPagina(1);
                  }}
                >
                  <option value="">{textos.panel.filtroTipo}</option>
                  {tiposSolicitud.map((k) => (
                    <option key={k} value={k}>
                      {textos.tipos[k as keyof typeof textos.tipos]}
                    </option>
                  ))}
                </SelectNativo>
              </CampoSuelto>
              {!propias && esAdmin && (
                <label>
                  <input
                    type="checkbox"
                    checked={ejemplo}
                    onChange={(e) => setEjemplo(e.target.checked)}
                  />
                  {textos.comun.ejemplo}
                </label>
              )}
            </>
          ) : (
            esTH && (
              <label>
                <input
                  type="checkbox"
                  checked={suplencia}
                  onChange={(e) => {
                    setSuplencia(e.target.checked);
                    setPagina(1);
                  }}
                />
                {textos.tandaFinal.incluirPrimera}
              </label>
            )
          )}
        </BarraFiltros>
      )}
      <TablaDatos
        consulta={lista}
        columnas={[
          "numero",
          "nombres",
          "tipo",
          "fecha_desde",
          "fecha_hasta",
          "duracion",
          "estado",
          "enviada_el",
        ]}
        columnasMovil={["numero", "tipo", "fecha_desde", "estado"]}
        celda={(c, f) =>
          // Si hay persona designada, la solicitud tiene primera aprobación aunque el departamento no tenga jefe.
          c === "estado" && f["sin_jefe"] === true && f["primera_por_designado"] !== true ? (
            <span className="grid gap-1">
              <Estado valor={String(f[c])} label={valor(f[c])} />
              <span className="text-muted-foreground">{etiqueta("sin_jefe")}</span>
            </span>
          ) : undefined
        }
        pagina={pagina}
        alPagina={setPagina}
        vacio={bandeja ? textos.comun.bandejaVacia : undefined}
        alQuitarFiltros={
          hayFiltros
            ? () => {
                setEstado("");
                setTipo("");
                setPagina(1);
              }
            : undefined
        }
        accion={(f) => (
          <div className="flex flex-wrap gap-2">
            {bandeja && (
              <Button onClick={() => setDecision({ fila: f, accion: "aprobar" })}>
                <Check aria-hidden="true" />
                {textos.acciones.aprobar}
              </Button>
            )}
            <Button asChild variant="outline">
              <Link to="/solicitud/$id" params={{ id: String(f["id"]) }}>
                <Eye aria-hidden="true" />
                {textos.comun.ver}
              </Link>
            </Button>
            {bandeja && (
              <Button
                variant="peligro"
                onClick={() => setDecision({ fila: f, accion: "rechazar" })}
              >
                <X aria-hidden="true" />
                {textos.acciones.rechazar}
              </Button>
            )}
          </div>
        )}
      />
      {decision && decision.accion === "aprobar" && (
        <Formulario
          titulo={textos.tandaFinal.aprobarPregunta}
          campos={[]}
          nombre="aprobar_solicitud"
          etiquetaEnviar={textos.tandaFinal.siAprobar}
          resumen={
            <div className="grid gap-2">
              {consecuencia && <p className="font-semibold">{consecuencia}</p>}
              <p>
                {nombre} · {valor(decision.fila["tipo"])} · {valor(decision.fila["fecha_desde"])} –{" "}
                {valor(decision.fila["fecha_hasta"])}
                {decision.fila["duracion"] ? ` · ${valor(decision.fila["duracion"])}` : ""}
              </p>
              {decision.fila["sin_jefe"] === true &&
                decision.fila["primera_por_designado"] !== true && (
                  <p className="text-muted-foreground">{textos.detalle.sinJefeAviso}</p>
                )}
              <Link
                to="/solicitud/$id"
                params={{ id: String(decision.fila["id"]) }}
                className="font-medium text-primary underline underline-offset-2"
              >
                {textos.tandaFinal.verDetalleCompleto}
              </Link>
            </div>
          }
          exito={(_, respuesta) => mensajeAprobacion(respuesta, nombre, esSuplente)}
          convertir={() => ({ p_solicitud_id: decision.fila["id"] })}
          alCerrar={() => setDecision(undefined)}
        />
      )}
      {decision && decision.accion === "rechazar" && (
        <Formulario
          titulo={textos.tandaFinal.rechazarSolicitud}
          campos={[{ clave: "motivo", tipo: "area" }]}
          nombre="rechazar_solicitud"
          etiquetaEnviar={textos.tandaFinal.rechazarSolicitud}
          exito={interpolar(textos.hecho.rechazada, { nombre })}
          convertir={(v) => ({ p_solicitud_id: decision.fila["id"], p_motivo: v["motivo"] })}
          alCerrar={() => setDecision(undefined)}
        />
      )}
    </Pagina>
  );
}
