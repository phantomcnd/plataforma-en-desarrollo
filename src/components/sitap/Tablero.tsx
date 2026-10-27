import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Pie, PieChart, Cell, Legend } from "recharts";
import { Input } from "@/components/ui/input";
import { Kpi, selectCls } from "./ui";
import { useAsistencias, useEmpleados, useSolicitudes, useNovedades, haceDias, hoy, estadoAsistenciaLabel } from "@/lib/sitap";
import { calcularIndicadores } from "@/lib/indicadores";

const colores = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

export function Tablero({ completo }: { completo?: boolean }) {
  const [desde, setDesde] = useState(haceDias(30));
  const [hasta, setHasta] = useState(hoy());
  const [dep, setDep] = useState("");
  const [tipo, setTipo] = useState("");
  const { data: rows = [] } = useAsistencias(desde, hasta);
  const { data: emps = [] } = useEmpleados();
  const { data: sols = [] } = useSolicitudes();
  const { data: nov = [] } = useNovedades();
  const empMap = useMemo(() => Object.fromEntries(emps.map((e) => [e.id, e])), [emps]);
  const deps = [...new Set(emps.map((e) => e.departamento))];
  const filt = rows.filter((r) => (!dep || empMap[r.empleado_id]?.departamento === dep) && (!tipo || empMap[r.empleado_id]?.tipo_personal === tipo));
  const ind = calcularIndicadores(filt);

  const porDep = deps.map((d) => {
    const i = calcularIndicadores(filt.filter((r) => empMap[r.empleado_id]?.departamento === d));
    return { nombre: d, ausentismo: i.tasaAusentismo, atrasos: i.atrasos };
  });
  const porDia = Object.entries(
    filt.reduce<Record<string, number>>((a, r) => ((a[r.fecha] = (a[r.fecha] ?? 0) + r.min_atraso), a), {}),
  ).sort().map(([f, m]) => ({ fecha: f.slice(5), minutos: m }));
  const porEstado = Object.entries(filt.reduce<Record<string, number>>((a, r) => ((a[r.estado] = (a[r.estado] ?? 0) + 1), a), {})).map(([k, v]) => ({ name: estadoAsistenciaLabel[k], value: v }));
  const topAtrasos = emps.map((e) => ({ e, i: calcularIndicadores(filt.filter((r) => r.empleado_id === e.id)) })).filter((x) => x.i.minutosAtraso > 0).sort((a, b) => b.i.minutosAtraso - a.i.minutosAtraso).slice(0, 5);
  const pend = sols.filter((s) => ["pendiente", "aprobado_jefe"].includes(s.estado)).length;
  const enVac = sols.filter((s) => s.tipo === "vacaciones" && ["aprobado", "cumplido"].includes(s.estado) && new Date(s.inicio) <= new Date() && new Date(s.fin) >= new Date()).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Input type="date" className="w-40" value={desde} onChange={(e) => setDesde(e.target.value)} />
        <Input type="date" className="w-40" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        <select className={selectCls + " w-52"} value={dep} onChange={(e) => setDep(e.target.value)}>
          <option value="">Todos los departamentos</option>{deps.map((d) => <option key={d}>{d}</option>)}
        </select>
        <select className={selectCls + " w-44"} value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="">Todo tipo de personal</option><option value="operativo">Operativo</option><option value="administrativo">Administrativo</option><option value="servicios">Servicios</option>
        </select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi titulo="Tasa de ausentismo" valor={`${ind.tasaAusentismo}%`} detalle="Horas no trabajadas / horas programadas" acento />
        <Kpi titulo="Cumplimiento de jornada" valor={`${ind.cumplimientoJornada}%`} />
        <Kpi titulo="Índice de puntualidad" valor={`${ind.puntualidad}%`} detalle={`${ind.atrasos} registros con atraso`} />
        <Kpi titulo="Horas no trabajadas" valor={ind.horasNoTrabajadas} detalle={`de ${ind.horasProgramadas} h programadas`} />
        {!completo && <>
          <Kpi titulo="Solicitudes pendientes" valor={pend} acento={pend > 0} />
          <Kpi titulo="Personal en vacaciones hoy" valor={enVac} />
          <Kpi titulo="Ausencias por verificar" valor={ind.ausencias} acento={ind.ausencias > 0} />
          <Kpi titulo="Novedades pendientes" valor={nov.filter((n) => n.estado === "pendiente").length} />
        </>}
        {completo && <>
          <Kpi titulo="Minutos de atraso" valor={ind.minutosAtraso} />
          <Kpi titulo="Registros justificados" valor={ind.justificados} />
          <Kpi titulo="Timbres incompletos" valor={ind.incompletos} />
          <Kpi titulo="Ausencias por verificar" valor={ind.ausencias} acento />
        </>}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel titulo="Ausentismo por departamento (%)">
          <BarChart data={porDep}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="nombre" fontSize={11} /><YAxis fontSize={11} /><Tooltip /><Bar dataKey="ausentismo" fill="var(--chart-1)" radius={[3, 3, 0, 0]} /></BarChart>
        </Panel>
        <Panel titulo="Minutos de atraso por día">
          <LineChart data={porDia}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="fecha" fontSize={11} /><YAxis fontSize={11} /><Tooltip /><Line dataKey="minutos" stroke="var(--chart-2)" strokeWidth={2} dot={false} /></LineChart>
        </Panel>
        <Panel titulo="Distribución por estado del registro">
          <PieChart><Pie data={porEstado} dataKey="value" nameKey="name" innerRadius={50} outerRadius={90}>{porEstado.map((_, i) => <Cell key={i} fill={colores[i % 5]} />)}</Pie><Tooltip /><Legend /></PieChart>
        </Panel>
        <div className="rounded-md border border-border bg-card p-4">
          <h3 className="mb-3 text-lg font-semibold uppercase">Mayor tiempo de atraso</h3>
          <ul className="space-y-2">{topAtrasos.map(({ e, i }) => (
            <li key={e.id} className="flex justify-between border-b border-border pb-1 text-sm"><span>{e.nombres} <span className="text-muted-foreground">· {e.departamento}</span></span><span className="font-semibold text-accent">{i.minutosAtraso} min</span></li>
          ))}</ul>
          <p className="mt-3 text-xs text-muted-foreground">Los indicadores son referenciales; no generan sanciones automáticas.</p>
        </div>
      </div>
    </div>
  );
}

function Panel({ titulo, children }: { titulo: string; children: React.ReactElement }) {
  return (
    <div className="rounded-md border border-border bg-card p-4">
      <h3 className="mb-3 text-lg font-semibold uppercase">{titulo}</h3>
      <div className="h-64"><ResponsiveContainer>{children}</ResponsiveContainer></div>
    </div>
  );
}
