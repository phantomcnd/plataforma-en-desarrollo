import { useConsulta } from "@/compartido/datos/consultas";
import { Skeleton } from "@/components/ui/skeleton";
import { tablero as t } from "@/compartido/textos/tablero";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { Barras, BarraPartes, Bloque, Cifra, Columnas, Dona } from "./Graficos";
import { cifra, porcentaje } from "./cifras";
import { SaldosPersonas, type SaldoPersona } from "./SaldosPersonas";

type Resumen = Record<string, number>;
type General = {
  personal_activo: number;
  asistencia: {
    resumen: Resumen;
    por_departamento: ({ departamento: string } & Resumen)[];
    por_mes: ({ mes: string } & Resumen)[];
    top_atrasos: { codigo: string; nombres: string; atrasos: number; minutos: number }[];
  };
  solicitudes_por_tipo: ({ categoria: string } & Resumen)[];
  solicitudes_por_estado: Resumen;
  vacaciones: Resumen;
  saldos: { resumen: Resumen; filas: SaldoPersona[] } | null;
};
const mesCorto = new Intl.DateTimeFormat("es-EC", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const nombreMes = (m: string) => mesCorto.format(new Date(`${m}-01T00:00:00Z`));
const n = (v: unknown) => Number(v ?? 0);

/** «Resumen con gráficos»: todo lo que el sistema cuenta en el periodo, en una sola lectura (`reporte_general`). */
export function Tablero({
  desde,
  hasta,
  departamento,
}: {
  desde: string;
  hasta: string;
  departamento: string;
}) {
  const q = useConsulta<General>("reporte_general", {
    p_desde: desde,
    p_hasta: hasta,
    ...(departamento ? { p_departamento_id: departamento } : {}),
  });
  if (q.error) return <p role="alert">{errorAmigable(q.error)}</p>;
  if (!q.data) return <Skeleton className="h-96 w-full" />;
  const { asistencia: a, solicitudes_por_estado: e, vacaciones: v } = q.data;
  const r = a.resumen;
  const conEntrada = n(r["dias_con_entrada"]);
  const aTiempo = n(r["dias_a_tiempo"]);
  const c = t.cifras;
  return (
    <div className="grid gap-5">
      <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <Cifra titulo={c.personal} valor={cifra(q.data.personal_activo)} />
        <Cifra
          titulo={c.puntualidad}
          valor={porcentaje(aTiempo, conEntrada)}
          detalle={interpolar(c.puntualidadDetalle, { n: aTiempo, m: conEntrada })}
        />
        <Cifra
          titulo={c.atrasos}
          valor={cifra(n(r["atrasos"]))}
          detalle={interpolar(c.atrasosDetalle, {
            n: n(r["personas_con_atraso"]),
            m: n(r["minutos_atraso"]),
          })}
        />
        <Cifra
          titulo={c.faltas}
          valor={cifra(n(r["faltas"]))}
          detalle={interpolar(c.faltasDetalle, {
            n: n(r["personas_con_falta"]),
            m: n(r["faltas_sin_justificar"]),
          })}
        />
        <Cifra
          titulo={c.salidas}
          valor={cifra(n(r["salidas_anticipadas"]))}
          detalle={interpolar(c.salidasDetalle, { n: n(r["excesos_almuerzo"]) })}
        />
        <Cifra
          titulo={c.tramite}
          valor={cifra(n(e["en_tramite"]))}
          detalle={interpolar(c.tramiteDetalle, { n: n(e["aprobadas"]), m: n(e["rechazadas"]) })}
        />
      </dl>
      <p className="text-sm text-muted-foreground">{t.soloAdministrativos}</p>

      <div className="grid gap-5 lg:grid-cols-2">
        <Bloque titulo={t.asistencia.titulo} ayuda={t.asistencia.ayuda}>
          <Dona
            centro={porcentaje(aTiempo, conEntrada)}
            subCentro={t.asistencia.centro}
            partes={[
              { nombre: t.asistencia.aTiempo, valor: aTiempo, color: "var(--estado-bien)" },
              {
                nombre: t.asistencia.conAtraso,
                valor: n(r["atrasos"]),
                color: "var(--estado-aviso)",
              },
              { nombre: t.asistencia.falta, valor: n(r["faltas"]), color: "var(--estado-grave)" },
            ]}
          />
        </Bloque>
        <Bloque titulo={t.departamentos.titulo} ayuda={t.departamentos.ayuda}>
          <Barras
            vacio={t.vacio}
            sufijo=" %"
            tope={100}
            color="var(--estado-bien)"
            filas={a.por_departamento
              .filter((d) => n(d["dias_con_entrada"]) > 0)
              .map((d) => ({
                nombre: d.departamento,
                valor: Math.round((n(d["dias_a_tiempo"]) / n(d["dias_con_entrada"])) * 1000) / 10,
                detalle: interpolar(t.departamentos.detalle, {
                  a: n(d["atrasos"]),
                  f: n(d["faltas"]),
                  s: n(d["salidas_anticipadas"]),
                }),
              }))
              .sort((x, y) => y.valor - x.valor)}
          />
        </Bloque>
      </div>

      <Bloque titulo={t.meses.titulo} ayuda={t.meses.ayuda}>
        <Columnas
          vacio={t.vacio}
          series={[
            { nombre: c.atrasos, color: "var(--serie-1)" },
            { nombre: c.faltas, color: "var(--serie-2)" },
            { nombre: c.salidas, color: "var(--serie-3)" },
          ]}
          grupos={a.por_mes.map((m) => ({
            etiqueta: nombreMes(m.mes),
            valores: [n(m["atrasos"]), n(m["faltas"]), n(m["salidas_anticipadas"])],
          }))}
        />
      </Bloque>

      <div className="grid gap-5 lg:grid-cols-2">
        <Bloque titulo={t.tipos.titulo} ayuda={t.tipos.ayuda}>
          <Barras
            vacio={t.vacio}
            filas={q.data.solicitudes_por_tipo.map((s) => ({
              nombre: s.categoria,
              valor: n(s["solicitudes"]),
              detalle: interpolar(t.tipos.detalle, {
                p: n(s["personas"]),
                a: n(s["aprobadas"]),
                t: n(s["en_tramite"]),
                r: n(s["rechazadas"]),
                extra:
                  (n(s["dias"]) ? interpolar(t.tipos.dias, { n: cifra(n(s["dias"])) }) : "") +
                  (n(s["horas"]) ? interpolar(t.tipos.horas, { n: cifra(n(s["horas"])) }) : ""),
              }),
            }))}
          />
        </Bloque>
        <div className="grid content-start gap-5">
          <Bloque titulo={t.estados.titulo}>
            <BarraPartes
              vacio={t.vacio}
              partes={[
                { nombre: t.estados.tramite, valor: n(e["en_tramite"]), color: "var(--serie-1)" },
                { nombre: t.estados.aprobadas, valor: n(e["aprobadas"]), color: "var(--serie-3)" },
                {
                  nombre: t.estados.rechazadas,
                  valor: n(e["rechazadas"]),
                  color: "var(--serie-2)",
                },
              ]}
            />
          </Bloque>
          <Bloque titulo={t.vacaciones.titulo}>
            <dl className="grid grid-cols-2 gap-3">
              {(
                [
                  ["pidieron", "personas_pidieron"],
                  ["tomaron", "personas_tomaron"],
                  ["tomados", "dias_tomados"],
                  ["programados", "dias_programados"],
                ] as const
              ).map(([k, campo]) => (
                <div key={k}>
                  <dt className="text-sm text-muted-foreground">{t.vacaciones[k]}</dt>
                  <dd className="font-display text-2xl font-extrabold">{cifra(n(v[campo]))}</dd>
                </div>
              ))}
            </dl>
          </Bloque>
        </div>
      </div>

      <Bloque titulo={t.top.titulo} ayuda={t.top.ayuda}>
        <Barras
          vacio={t.vacio}
          color="var(--serie-2)"
          filas={a.top_atrasos.map((p) => ({
            nombre: `${p.nombres} (${p.codigo})`,
            valor: n(p.atrasos),
            detalle: interpolar(t.top.detalle, { n: n(p.minutos) }),
          }))}
        />
      </Bloque>

      {q.data.saldos && (
        <SaldosPersonas resumen={q.data.saldos.resumen} filas={q.data.saldos.filas} />
      )}
    </div>
  );
}
