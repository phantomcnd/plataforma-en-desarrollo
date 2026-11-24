import { useConsulta } from "@/compartido/datos/consultas";
import { AvisoCobertura } from "@/compartido/componentes/AvisoCobertura";
import { Skeleton } from "@/components/ui/skeleton";
import { tablero as t } from "@/compartido/textos/tablero";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { Barras, Bloque, Cifra, Cifras, Seccion } from "./Graficos";
import { cifra } from "./cifras";
import { SeccionAsistencia, type DatosAsistencia } from "./SeccionAsistencia";
import { SaldosPersonas, type SaldoPersona } from "./SaldosPersonas";

type Resumen = Record<string, number>;
type General = {
  personal_activo: number;
  asistencia: DatosAsistencia;
  solicitudes_por_tipo: ({ categoria: string } & Resumen)[];
  solicitudes_por_estado: Resumen;
  vacaciones: Resumen;
  saldos: { resumen: Resumen; filas: SaldoPersona[] } | null;
};
const n = (v: unknown) => Number(v ?? 0);
const fecha = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeZone: "UTC" });
const verFecha = (f: string) => fecha.format(new Date(`${f}T00:00:00Z`));

/**
 * «Resumen con gráficos» (`reporte_general`), en tres secciones numeradas que se leen de arriba abajo:
 * 1. Asistencia, 2. Solicitudes y 3. Vacaciones. Arriba, una línea recuerda qué periodo y qué departamento se ven.
 */
export function Tablero({
  desde,
  hasta,
  departamento,
  nombreDepartamento,
  empleado,
  nombreEmpleado,
}: {
  desde: string;
  hasta: string;
  departamento: string;
  nombreDepartamento?: string | undefined;
  empleado: string;
  nombreEmpleado?: string | undefined;
}) {
  const q = useConsulta<General>("reporte_general", {
    p_desde: desde,
    p_hasta: hasta,
    p_departamento_id: departamento || null,
    p_empleado_id: empleado || null,
  });
  if (q.error) return <p role="alert">{errorAmigable(q.error)}</p>;
  if (!q.data) return <Skeleton className="h-96 w-full" />;
  const { solicitudes_por_estado: e, vacaciones: v, solicitudes_por_tipo: tipos } = q.data;
  const s = t.solicitudes;
  const vac = t.vacaciones;
  return (
    <div className="grid gap-10">
      <p className="rounded-lg bg-muted px-4 py-2.5 text-sm font-medium">
        {interpolar(t.encabezado, {
          desde: verFecha(desde),
          hasta: verFecha(hasta),
          departamento: nombreDepartamento ?? t.todos,
          persona: nombreEmpleado ?? t.todoPersonal,
          n: cifra(q.data.personal_activo),
        })}
      </p>

      {!empleado && <AvisoCobertura departamento={departamento || undefined} />}

      <SeccionAsistencia datos={q.data.asistencia} porDepartamento={!departamento && !empleado} />

      <Seccion numero={2} titulo={s.titulo} ayuda={s.ayuda}>
        <Cifras>
          <Cifra
            principal
            titulo={s.tramite}
            valor={cifra(n(e["en_tramite"]))}
            detalle={s.tramiteDetalle}
          />
          <Cifra titulo={s.aprobadas} valor={cifra(n(e["aprobadas"]))} />
          <Cifra titulo={s.rechazadas} valor={cifra(n(e["rechazadas"]))} />
        </Cifras>
        <Bloque titulo={s.tipos.titulo} ayuda={s.tipos.ayuda}>
          <Barras
            vacio={t.vacio}
            filas={tipos
              .map((x) => ({
                nombre: x.categoria,
                valor: n(x["solicitudes"]),
                detalle: interpolar(s.tipos.detalle, {
                  p: n(x["personas"]),
                  a: n(x["aprobadas"]),
                  t: n(x["en_tramite"]),
                  r: n(x["rechazadas"]),
                  extra:
                    (n(x["dias"]) ? interpolar(s.tipos.dias, { n: cifra(n(x["dias"])) }) : "") +
                    (n(x["horas"]) ? interpolar(s.tipos.horas, { n: cifra(n(x["horas"])) }) : ""),
                }),
              }))
              .sort((x, y) => y.valor - x.valor)}
          />
        </Bloque>
      </Seccion>

      <Seccion numero={3} titulo={vac.titulo} ayuda={vac.ayuda}>
        <Cifras>
          <Cifra titulo={vac.pidieron} valor={cifra(n(v["personas_pidieron"]))} />
          <Cifra titulo={vac.tomaron} valor={cifra(n(v["personas_tomaron"]))} />
          <Cifra titulo={vac.tomados} valor={cifra(n(v["dias_tomados"]))} />
          <Cifra
            titulo={vac.programados}
            valor={cifra(n(v["dias_programados"]))}
            detalle={vac.programadosDetalle}
          />
        </Cifras>
        {q.data.saldos && (
          <SaldosPersonas resumen={q.data.saldos.resumen} filas={q.data.saldos.filas} />
        )}
      </Seccion>
    </div>
  );
}
