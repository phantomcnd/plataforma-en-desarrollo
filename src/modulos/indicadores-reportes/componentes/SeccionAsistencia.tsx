import { tablero } from "@/compartido/textos/tablero";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { BarraDividida, Barras, Bloque, Cifra, Cifras, Columnas, Seccion } from "./Graficos";
import { cifra, porcentaje } from "./cifras";

type Resumen = Record<string, number>;
export type DatosAsistencia = {
  resumen: Resumen;
  por_departamento: ({ departamento: string } & Resumen)[];
  por_mes: ({ mes: string } & Resumen)[];
  top_atrasos: { codigo: string; nombres: string; atrasos: number; minutos: number }[];
};

const t = tablero.asistencia;
const n = (v: unknown) => Number(v ?? 0);
const mesCorto = new Intl.DateTimeFormat("es-EC", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const nombreMes = (m: string) => mesCorto.format(new Date(`${m}-01T00:00:00Z`));

/**
 * Sección 1 del resumen: primero las cuatro cifras, después cómo fueron los días, qué departamento llega más a
 * tiempo, quiénes se atrasaron más y, si el periodo tiene varios meses, cómo cambió mes a mes.
 */
export function SeccionAsistencia({
  datos: a,
  porDepartamento,
}: {
  datos: DatosAsistencia;
  /** Falso cuando se filtra una persona o un departamento: comparar un solo grupo no aporta. */
  porDepartamento: boolean;
}) {
  const r = a.resumen;
  const conEntrada = n(r["dias_con_entrada"]);
  const aTiempo = n(r["dias_a_tiempo"]);
  const sinDatos = conEntrada + n(r["faltas"]) === 0;
  const departamentos = a.por_departamento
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
    .sort((x, y) => y.valor - x.valor);
  const dias = (v: number) => interpolar(t.dias.unidad, { n: cifra(v) });
  const conDepartamentos = porDepartamento && departamentos.length > 1;
  return (
    <Seccion numero={1} titulo={t.titulo} ayuda={t.ayuda}>
      {sinDatos ? (
        <p className="rounded-lg border border-border bg-card p-5 text-muted-foreground">
          {t.sinDatos}
        </p>
      ) : (
        <>
          <Cifras>
            <Cifra
              principal
              titulo={t.puntualidad}
              valor={porcentaje(aTiempo, conEntrada)}
              detalle={interpolar(t.puntualidadDetalle, { n: aTiempo, m: conEntrada })}
            />
            <Cifra
              titulo={t.atrasos}
              valor={cifra(n(r["atrasos"]))}
              detalle={interpolar(t.atrasosDetalle, {
                n: n(r["personas_con_atraso"]),
                m: cifra(n(r["minutos_atraso"])),
              })}
            />
            <Cifra
              titulo={t.faltas}
              valor={cifra(n(r["faltas"]))}
              detalle={interpolar(t.faltasDetalle, {
                n: n(r["personas_con_falta"]),
                m: n(r["faltas_sin_justificar"]),
              })}
            />
            <Cifra
              titulo={t.salidas}
              valor={cifra(n(r["salidas_anticipadas"]))}
              detalle={interpolar(t.salidasDetalle, { n: n(r["excesos_almuerzo"]) })}
            />
          </Cifras>

          <Bloque titulo={t.dias.titulo} ayuda={t.dias.ayuda}>
            <BarraDividida
              vacio={tablero.vacio}
              partes={[
                {
                  nombre: t.dias.aTiempo,
                  valor: aTiempo,
                  texto: dias(aTiempo),
                  color: "var(--estado-bien)",
                },
                {
                  nombre: t.dias.tarde,
                  valor: n(r["atrasos"]),
                  texto: dias(n(r["atrasos"])),
                  color: "var(--estado-aviso)",
                },
                {
                  nombre: t.dias.falta,
                  valor: n(r["faltas"]),
                  texto: dias(n(r["faltas"])),
                  color: "var(--estado-grave)",
                },
              ]}
            />
          </Bloque>

          <div className={`grid gap-4 ${conDepartamentos ? "lg:grid-cols-2" : ""}`}>
            {conDepartamentos && (
              <Bloque titulo={t.departamentos.titulo} ayuda={t.departamentos.ayuda}>
                <Barras
                  vacio={tablero.vacio}
                  sufijo=" %"
                  tope={100}
                  color="var(--serie-1)"
                  filas={departamentos}
                />
              </Bloque>
            )}
            <Bloque titulo={t.top.titulo} ayuda={t.top.ayuda}>
              <Barras
                vacio={tablero.vacio}
                color="var(--serie-2)"
                filas={a.top_atrasos.map((p) => ({
                  nombre: `${p.nombres} (${p.codigo})`,
                  valor: n(p.atrasos),
                  detalle: interpolar(t.top.detalle, { n: cifra(n(p.minutos)) }),
                }))}
              />
            </Bloque>
          </div>

          {a.por_mes.length > 1 && (
            <Bloque titulo={t.meses.titulo} ayuda={t.meses.ayuda}>
              <Columnas
                series={[
                  { nombre: t.atrasos, color: "var(--serie-1)" },
                  { nombre: t.faltas, color: "var(--serie-2)" },
                  { nombre: t.salidas, color: "var(--serie-3)" },
                ]}
                grupos={a.por_mes.map((m) => ({
                  etiqueta: nombreMes(m.mes),
                  valores: [n(m["atrasos"]), n(m["faltas"]), n(m["salidas_anticipadas"])],
                }))}
              />
            </Bloque>
          )}
        </>
      )}
    </Seccion>
  );
}
