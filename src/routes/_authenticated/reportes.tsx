import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { FileDown, FileSpreadsheet, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Encabezado } from "@/components/sitap/ui";
import { useAsistencias, useEmpleados, useSolicitudes, useNovedades, haceDias, hoy, descargar, estadoAsistenciaLabel, estadoSolicitudLabel, tipoSolicitudLabel } from "@/lib/sitap";
import { calcularIndicadores, toCSV } from "@/lib/indicadores";

export const Route = createFileRoute("/_authenticated/reportes")({
  head: () => ({ meta: [{ title: "Reportes y exportaciones – SITAP" }, { name: "description", content: "Descarga de reportes en CSV/Excel." }] }),
  component: Reportes,
});

function Reportes() {
  const [desde, setDesde] = useState(haceDias(30));
  const [hasta, setHasta] = useState(hoy());
  const { data: asis = [] } = useAsistencias(desde, hasta);
  const { data: emps = [] } = useEmpleados();
  const { data: sols = [] } = useSolicitudes();
  const { data: nov = [] } = useNovedades();
  const e = Object.fromEntries(emps.map((x) => [x.id, x]));
  const enRango = (f: string) => f.slice(0, 10) >= desde && f.slice(0, 10) <= hasta;

  const reportes = [
    { t: "Asistencia detallada", d: "Todos los timbres con atrasos y estado", f: () => asis.map((r) => ({ codigo: e[r.empleado_id]?.codigo, funcionario: e[r.empleado_id]?.nombres, departamento: e[r.empleado_id]?.departamento, fecha: r.fecha, entrada_prog: r.entrada_prog, entrada_real: r.entrada_real, salida_prog: r.salida_prog, salida_real: r.salida_real, min_atraso: r.min_atraso, min_salida_anticipada: r.min_salida_anticipada, min_no_trabajados: r.min_no_trabajados, fuente: r.fuente, estado: estadoAsistenciaLabel[r.estado], observaciones: r.observaciones })) },
    { t: "Indicadores por funcionario", d: "Ausentismo, puntualidad y horas no trabajadas", f: () => emps.map((x) => { const i = calcularIndicadores(asis.filter((r) => r.empleado_id === x.id)); return { codigo: x.codigo, funcionario: x.nombres, departamento: x.departamento, registros: i.registros, atrasos: i.atrasos, minutos_atraso: i.minutosAtraso, horas_no_trabajadas: i.horasNoTrabajadas, tasa_ausentismo: i.tasaAusentismo, puntualidad: i.puntualidad }; }) },
    { t: "Vacaciones y permisos", d: "Solicitudes del período con su estado", f: () => sols.filter((s) => enRango(s.inicio)).map((s) => ({ tipo: tipoSolicitudLabel[s.tipo], funcionario: e[s.empleado_id]?.nombres, inicio: s.inicio, fin: s.fin, dias: s.dias, minutos: s.minutos, categoria: s.categoria, motivo: s.motivo, aprobador: s.aprobador, estado: estadoSolicitudLabel[s.estado] })) },
    { t: "Novedades", d: "Novedades registradas en el período", f: () => nov.filter((n) => enRango(n.fecha)).map((n) => ({ funcionario: e[n.empleado_id]?.nombres, fecha: n.fecha, tipo: n.tipo, descripcion: n.descripcion, minutos: n.minutos, estado: n.estado })) },
    { t: "Nómina de personal", d: "Datos laborales (sin identificación)", f: () => emps.map((x) => ({ codigo: x.codigo, nombres: x.nombres, cargo: x.cargo, departamento: x.departamento, tipo: x.tipo_personal, ingreso: x.fecha_ingreso, estado: x.estado, correo: x.correo, jefe: x.jefe_inmediato, regimen: x.regimen, saldo_vacaciones: x.saldo_vacaciones })) },
  ];

  const excel = async (titulo: string, filas: Record<string, unknown>[]) => {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(filas), titulo.slice(0, 31));
    XLSX.writeFile(wb, `${titulo.toLowerCase().replace(/\s+/g, "_")}_${desde}_${hasta}.xlsx`);
  };

  return (
    <div>
      <Encabezado titulo="Reportes y exportaciones" descripcion="Descarga en Excel (.xlsx) o CSV, o imprime en PDF.">
        <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" />Imprimir / PDF</Button>
      </Encabezado>
      <div className="mb-4 flex gap-2">
        <Input type="date" className="w-40" value={desde} onChange={(ev) => setDesde(ev.target.value)} />
        <Input type="date" className="w-40" value={hasta} onChange={(ev) => setHasta(ev.target.value)} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {reportes.map((r) => (
          <div key={r.t} className="flex flex-col justify-between rounded-md border border-border border-t-4 border-t-primary bg-card p-4">
            <div><h3 className="text-xl font-semibold uppercase">{r.t}</h3><p className="text-sm text-muted-foreground">{r.d}</p></div>
            <div className="mt-4 flex gap-2"><Button variant="outline" onClick={() => excel(r.t, r.f())}><FileSpreadsheet className="h-4 w-4" />Excel</Button><Button onClick={() => descargar(`${r.t.toLowerCase().replace(/\s+/g, "_")}_${desde}_${hasta}.csv`, toCSV(r.f()))}>
              <FileDown className="h-4 w-4" />CSV
            </Button></div>
          </div>
        ))}
      </div>
    </div>
  );
}
