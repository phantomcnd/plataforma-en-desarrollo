import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { selectCls } from "@/components/sitap/ui";
import { intersecta } from "@/lib/dashboard";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Encabezado, Estado, Tabla } from "@/components/sitap/ui";
import { AccionesSolicitud } from "@/components/sitap/Solicitudes";
import { useEmpleados, useSolicitudes, estadoSolicitudLabel, tipoSolicitudLabel, fmtFechaHora } from "@/lib/sitap";

export const Route = createFileRoute("/_authenticated/aprobaciones")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { title: "Justificaciones y aprobaciones – SITAP" }, { name: "description", content: "Bandeja de aprobación de solicitudes." }, { property: "og:title", content: "Justificaciones y aprobaciones – SITAP" }, { property: "og:description", content: "Bandeja de aprobación de solicitudes." }] }),
  component: Aprobaciones,
});

function Aprobaciones() {
  const { data: sols = [] } = useSolicitudes();
  const { data: emps = [] } = useEmpleados();
  const [dep,setDep] = useState("");
  const [desde,setDesde] = useState("");
  const [hasta,setHasta] = useState("");
  const empMap = Object.fromEntries(emps.map((e) => [e.id, e]));
  const pendientes = sols.filter((s) => ["pendiente", "aprobado_jefe", "correccion"].includes(s.estado) && (!dep || empMap[s.empleado_id]?.departamento===dep) && intersecta(s.inicio,s.fin,desde||"2000-01-01",hasta||"2099-12-31"));
  const pasos = ["1. Registro de solicitud", "2. Revisión del jefe inmediato", "3. Verificación de Talento Humano", "4. Actualización de indicadores"];
  return (
    <div>
      <Encabezado titulo="Justificaciones y aprobaciones" descripcion={`${pendientes.length} solicitudes en trámite`} />
      <div className="mb-4 grid gap-2 sm:grid-cols-4">
        {pasos.map((p, i) => <div key={p} className={"rounded-md border p-3 text-sm font-semibold " + (i === 1 || i === 2 ? "border-accent bg-accent/5" : "border-border bg-card")}>{p}</div>)}
      </div>
      <div className="mb-4 flex flex-wrap gap-2"><Input aria-label="Desde" type="date" className="w-40" value={desde} onChange={e=>setDesde(e.target.value)} /><Input aria-label="Hasta" type="date" className="w-40" value={hasta} onChange={e=>setHasta(e.target.value)} /><select aria-label="Departamento" className={selectCls+" w-52"} value={dep} onChange={e=>setDep(e.target.value)}><option value="">Todos los departamentos</option>{[...new Set(emps.map(e=>e.departamento))].map(d=><option key={d}>{d}</option>)}</select></div>
      <Tabla>
        <Table>
          <TableHeader><TableRow><TableHead>Tipo</TableHead><TableHead>Funcionario</TableHead><TableHead>Jefe inmediato</TableHead><TableHead>Desde</TableHead><TableHead>Hasta</TableHead><TableHead>Motivo</TableHead><TableHead>Etapa</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {pendientes.map((s) => (
              <TableRow key={s.id}>
                <TableCell>{s.anticipo_vacaciones ? "Anticipo de vacaciones" : tipoSolicitudLabel[s.tipo]}{s.anticipo_vacaciones && <span className="block text-xs text-orange">{s.dias} d · Saldo: {empMap[s.empleado_id]?.saldo_vacaciones ?? "Por validar"}</span>}</TableCell>
                <TableCell className="font-medium">{empMap[s.empleado_id]?.nombres}</TableCell>
                <TableCell>{s.aprobador ?? empMap[s.empleado_id]?.jefe_inmediato}</TableCell>
                <TableCell>{fmtFechaHora(s.inicio)}</TableCell><TableCell>{fmtFechaHora(s.fin)}</TableCell>
                <TableCell>{s.motivo}</TableCell>
                <TableCell><Estado valor={s.estado} label={estadoSolicitudLabel[s.estado]} /></TableCell>
                <TableCell><AccionesSolicitud s={s} /></TableCell>
              </TableRow>
            ))}
            {!pendientes.length && <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">No hay solicitudes pendientes</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Tabla>
    </div>
  );
}
