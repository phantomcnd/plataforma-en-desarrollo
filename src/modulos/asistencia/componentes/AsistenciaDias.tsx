import { useState } from "react";
import { BarraFiltros } from "@/compartido/componentes/BarraFiltros";
import { Link } from "@tanstack/react-router";
import { AvisoCobertura } from "@/compartido/componentes/AvisoCobertura";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import type { Lista } from "@/compartido/datos/rpc";
import { CampoSuelto } from "@/compartido/componentes/CampoSuelto";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Button } from "@/components/ui/button";
import { FilePenLine } from "lucide-react";
import { Input } from "@/components/ui/input";
import { SelectNativo } from "@/components/ui/select-nativo";
import { textos, etiqueta } from "@/compartido/textos/textos";
import { interpolar } from "@/compartido/utilidades/plantilla";
import {
  eventosSinJustificar,
  presentarDia,
  type EventoJustificable,
} from "@/compartido/utilidades/asistencia";
import { POR_PAGINA, TODAS } from "@/compartido/datos/rpc";
import { esGestion } from "@/compartido/utilidades/permisos";

const t = textos.asistencia;
const hoy = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Guayaquil" }).format(new Date());
const dias = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86400000;
const botonDe: Record<EventoJustificable, string> = {
  atraso: t.justificarAtraso,
  falta: t.justificarFalta,
  salida_anticipada: t.justificarSalida,
};
type MarcaHoy = { tipo: string; programada: string | null; vencida?: boolean };
type EstadoMarcasHoy = { marcas?: MarcaHoy[] };
type DetalleMarca = { tipo: string; hora: string | null };

/**
 * «Asistencia por día»: una fila por persona y día con sus marcas y lo que pasó. La calcula el servidor
 * (solo para el personal administrativo). Quien mira lo propio puede justificar desde aquí.
 */
export function AsistenciaDias({ propia }: { propia: boolean }) {
  const [desde, setDesde] = useState(hoy().slice(0, 7) + "-01");
  const [hasta, setHasta] = useState(hoy());
  const [departamento, setDepartamento] = useState("");
  const [soloNovedades, setSoloNovedades] = useState(false);
  const [pagina, setPagina] = useState(1);
  const resumen = useResumen();
  const rol = resumen.data?.rol;
  const propiaId = resumen.data?.funcionario_id ?? undefined;
  const puedeFiltrarDepartamento = !propia && esGestion(rol);
  const departamentos = useConsulta<Lista>(
    "listar_catalogo",
    { p_catalogo: "departamentos", p_limite: TODAS },
    puedeFiltrarDepartamento,
  );
  const rangoValido =
    Boolean(desde && hasta) && dias(desde, hasta) >= 0 && dias(desde, hasta) <= 366;
  const fechaHoy = hoy();
  const estadoHoy = useConsulta<EstadoMarcasHoy>(
    "marcaciones_hoy",
    {},
    propia && rangoValido && desde <= fechaHoy && fechaHoy <= hasta,
  );
  const q = useConsulta<Lista>(
    "asistencia_detalle",
    {
      p_desde: desde,
      p_hasta: hasta,
      p_solo_novedades: soloNovedades,
      p_desplazamiento: (pagina - 1) * POR_PAGINA,
      ...(departamento ? { p_departamento_id: departamento } : {}),
      ...(propia ? { p_empleado_id: propiaId } : {}),
    },
    rangoValido && (!propia || Boolean(propiaId)),
  );
  const lista = {
    data: q.data && { ...q.data, filas: q.data.filas.map(presentarDia) },
    isPending: q.isPending && rangoValido,
    error: q.error,
    refetch: q.refetch,
  };
  const cambiar = (poner: (v: string) => void) => (v: string) => {
    poner(v);
    setPagina(1);
  };
  return (
    <div>
      <p className="mb-4 text-muted-foreground">{t.soloAdministrativos}</p>
      {propia && (
        <aside className="mb-4 rounded-md border border-border bg-muted/40 p-4">
          <h2 className="mb-2 font-semibold">{t.guiaPropiaTitulo}</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>{t.guiaCuatroMarcas}</li>
            <li>{t.guiaMarcaAusente}</li>
            <li>{t.guiaFalta}</li>
            <li>{t.guiaAlmuerzo}</li>
          </ul>
        </aside>
      )}
      <AvisoCobertura departamento={departamento || undefined} />
      <BarraFiltros>
        <CampoSuelto etiqueta={t.desde} ancho="sm:w-48">
          <Input type="date" value={desde} onChange={(e) => cambiar(setDesde)(e.target.value)} />
        </CampoSuelto>
        <CampoSuelto etiqueta={t.hasta} ancho="sm:w-48">
          <Input type="date" value={hasta} onChange={(e) => cambiar(setHasta)(e.target.value)} />
        </CampoSuelto>
        {puedeFiltrarDepartamento && (
          <CampoSuelto etiqueta={t.departamento}>
            <SelectNativo
              value={departamento}
              onChange={(e) => cambiar(setDepartamento)(e.target.value)}
            >
              <option value="">{t.todosDepartamentos}</option>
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
        <label>
          <input
            type="checkbox"
            checked={soloNovedades}
            onChange={(e) => {
              setSoloNovedades(e.target.checked);
              setPagina(1);
            }}
          />
          {t.soloNovedades}
        </label>
      </BarraFiltros>
      {!rangoValido ? (
        <p role="alert">{t.rangoInvalido}</p>
      ) : (
        <TablaDatos
          consulta={lista}
          columnas={[
            "fecha",
            ...(propia ? [] : ["nombres"]),
            "horario",
            ...(propia ? ["detalle_marcaciones"] : ["entrada", "salida_marcada"]),
            "novedad",
          ]}
          celda={
            propia
              ? (columna, f) => {
                  if (columna !== "detalle_marcaciones") return undefined;
                  const marcas = Array.isArray(f["detalle_marcaciones"])
                    ? (f["detalle_marcaciones"] as DetalleMarca[])
                    : [];
                  const esHoy = String(f["fecha"]) === fechaHoy;
                  const actuales = esHoy ? (estadoHoy.data?.marcas ?? []) : [];
                  const hayVencida = marcas.some(
                    (m) => !m.hora && actuales.some((a) => a.tipo === m.tipo && a.vencida),
                  );
                  return (
                    <div className="min-w-52 space-y-1.5 text-sm">
                      {marcas.map((m) => {
                        const actual = actuales.find((a) => a.tipo === m.tipo);
                        return (
                          <div key={m.tipo}>
                            <span className="font-medium">{etiqueta(m.tipo)}: </span>
                            <span
                              className={
                                !m.hora && actual?.vencida
                                  ? "font-semibold text-destructive"
                                  : m.hora
                                    ? ""
                                    : "text-muted-foreground"
                              }
                            >
                              {m.hora ??
                                (actual?.vencida ? t.marcaVencida : t.marcaNoRegistrada)}
                            </span>
                            {!m.hora && actual?.programada && (
                              <span className="ml-1 text-muted-foreground">
                                ({interpolar(t.marcar.programada, { hora: actual.programada })})
                              </span>
                            )}
                          </div>
                        );
                      })}
                      {hayVencida && (
                        <p className="pt-1 text-sm text-destructive">{t.marcaVencidaAyuda}</p>
                      )}
                    </div>
                  );
                }
              : undefined
          }
          pagina={pagina}
          alPagina={setPagina}
          accion={
            propia
              ? (f) => (
                  <div className="flex flex-wrap gap-2">
                    {eventosSinJustificar(f).map((evento) => (
                      <Button key={evento} asChild variant="outline">
                        <Link
                          to="/mis-solicitudes/nueva/$tipo"
                          params={{ tipo: "justificacion" }}
                          search={{ fecha: String(f["fecha"]), evento }}
                        >
                          <FilePenLine aria-hidden="true" />
                          {botonDe[evento]}
                        </Link>
                      </Button>
                    ))}
                  </div>
                )
              : undefined
          }
        />
      )}
    </div>
  );
}
