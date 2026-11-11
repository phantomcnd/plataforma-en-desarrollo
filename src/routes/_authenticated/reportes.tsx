import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { FileDown, FileSpreadsheet, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { exportarExcel, exportarPDF } from "@/lib/exportar";
import { intersecta } from "@/lib/dashboard";
import { selectCls } from "@/components/sitap/ui";
import { Encabezado } from "@/components/sitap/ui";
import { useAsistencias, useEmpleados, useSolicitudes, useNovedades, haceDias, hoy, descargar, estadoAsistenciaLabel, estadoSolicitudLabel, tipoSolicitudLabel } from "@/lib/sitap";
import { calcularIndicadores, toCSV } from "@/lib/indicadores";

export const Route = createFileRoute("/_authenticated/reportes")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { title: "Reportes y exportaciones – SITAP" }, { name: "description", content: "Descarga de reportes en CSV/Excel." }, { property: "og:title", content: "Reportes y exportaciones – SITAP" }, { property: "og:description", content: "Descarga de reportes en CSV/Excel." }] }),
  component: Reportes,
});

function Reportes() {
  const [desde, setDesde] = useState(haceDias(30));
  const [hasta, setHasta] = useState(hoy());
  const [dep, setDep] = useState("");
  const { data: allAsis = [] } = useAsistencias(desde, hasta);
  const { data: allEmps = [] } = useEmpleados();
  const { data: sols = [] } = useSolicitudes();
  const { data: nov = [] } = useNovedades();
  const emps = allEmps.filter(e => !dep || e.departamento === dep);
  const ids = new Set(emps.map(e=>e.id));
  const asis = allAsis.filter(r=>ids.has(r.empleado_id));
  const e = Object.fromEntries(emps.map((x) => [x.id, x]));
  const enRango = (f: string) => f.slice(0, 10) >= desde && f.slice(0, 10) <= hasta;

  const reportes = [
    { t: "Asistencia detallada", d: "Todos los timbres con atrasos y estado", f: () => asis.map((r) => ({ codigo: e[r.empleado_id]?.codigo, funcionario: e[r.empleado_id]?.nombres, departamento: e[r.empleado_id]?.departamento, fecha: r.fecha, entrada_prog: r.entrada_prog, entrada_real: r.entrada_real, salida_prog: r.salida_prog, salida_real: r.salida_real, min_atraso: r.min_atraso, min_salida_anticipada: r.min_salida_anticipada, min_no_trabajados: r.min_no_trabajados, fuente: r.fuente, estado: estadoAsistenciaLabel[r.estado], observaciones: r.observaciones })) },
    { t: "Indicadores por funcionario", d: "Ausentismo, puntualidad y horas no trabajadas", f: () => emps.map((x) => { const i = calcularIndicadores(asis.filter((r) => r.empleado_id === x.id)); return { codigo: x.codigo, funcionario: x.nombres, departamento: x.departamento, registros: i.registros, atrasos: i.atrasos, minutos_atraso: i.minutosAtraso, horas_no_trabajadas: i.horasNoTrabajadas, tasa_ausentismo: i.tasaAusentismo, puntualidad: i.puntualidad }; }) },
    { t: "Vacaciones y permisos", d: "Solicitudes del período con su estado", f: () => sols.filter((s) => ids.has(s.empleado_id) && intersecta(s.inicio,s.fin,desde,hasta)).map((s) => ({ tipo: tipoSolicitudLabel[s.tipo], funcionario: e[s.empleado_id]?.nombres, inicio: s.inicio, fin: s.fin, dias: s.dias, minutos: s.minutos, categoria: s.categoria, motivo: s.motivo, aprobador: s.aprobador, estado: estadoSolicitudLabel[s.estado] })) },
    { t: "Novedades", d: "Novedades registradas en el período", f: () => nov.filter((n) => ids.has(n.empleado_id) && enRango(n.fecha)).map((n) => ({ funcionario: e[n.empleado_id]?.nombres, fecha: n.fecha, tipo: n.tipo, descripcion: n.descripcion, minutos: n.minutos, estado: n.estado })) },
    { t: "Nómina de personal", d: "Datos laborales (sin identificación)", f: () => emps.map((x) => ({ codigo: x.codigo, nombres: x.nombres, cargo: x.cargo, departamento: x.departamento, tipo: x.tipo_personal, ingreso: x.fecha_ingreso, estado: x.estado, correo: x.correo, jefe: x.jefe_inmediato, regimen: x.regimen, saldo_vacaciones: x.saldo_vacaciones })) },
  ];

  const excel = (titulo: string, filas: Record<string, unknown>[]) => exportarExcel(titulo,filas,`${titulo}_${desde}_${hasta}`);

  return (
    <div>
      <Encabezado titulo="Reportes y exportaciones" descripcion="Descarga en Excel (.xlsx) o CSV, o imprime en PDF.">
        <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" />Imprimir / PDF</Button>
      </Encabezado>
      <div className="mb-4 flex flex-wrap gap-2">
        <Input type="date" className="w-40" value={desde} onChange={(ev) => setDesde(ev.target.value)} />
        <Input type="date" className="w-40" value={hasta} onChange={(ev) => setHasta(ev.target.value)} />
        <select aria-label="Departamento" className={selectCls+" w-52"} value={dep} onChange={ev=>setDep(ev.target.value)}><option value="">Todos los departamentos</option>{[...new Set(allEmps.map(e=>e.departamento))].map(d=><option key={d}>{d}</option>)}</select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {reportes.map((r) => (
          <div key={r.t} className="flex flex-col justify-between rounded-md border border-border border-t-4 border-t-primary bg-card p-4">
            <div><h3 className="text-xl font-semibold uppercase">{r.t}</h3><p className="text-sm text-muted-foreground">{r.d}</p></div>
            <div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" onClick={() => excel(r.t, r.f())}><FileSpreadsheet className="h-4 w-4" />Excel</Button><Button onClick={() => descargar(`${r.t.toLowerCase().replace(/\s+/g, "_")}_${desde}_${hasta}.csv`, toCSV(r.f()))}>
              <FileDown className="h-4 w-4" />CSV
            </Button><Button variant="outline" onClick={()=>exportarPDF(r.t,r.f(),`${desde} a ${hasta}`)}><FileDown />PDF</Button></div>
          </div>
        ))}
      </div>
    </div>
  );
}
