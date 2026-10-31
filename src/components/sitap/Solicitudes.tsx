import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Paperclip } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Encabezado, Estado, Tabla, Campo, selectCls, Kpi } from "./ui";
import { useEmpleados, useSolicitudes, useInvalidate, estadoSolicitudLabel, fmtFecha, fmtFechaHora, type Solicitud } from "@/lib/sitap";
import { diasCalendario } from "@/lib/indicadores";

type Tipo = "vacaciones" | "permiso_personal" | "permiso_institucional";

const categorias: Record<Tipo, string[]> = {
  vacaciones: ["Programadas", "Anticipadas", "Por necesidad"],
  permiso_personal: ["Cita médica", "Asunto familiar", "Trámite personal", "Matriculación de hijos", "Otro"],
  permiso_institucional: ["Comisión de servicios", "Capacitación", "Reunión oficial", "Diligencia institucional", "Representación"],
};

export function SolicitudesPage({ tipo, titulo, descripcion }: { tipo: Tipo; titulo: string; descripcion: string }) {
  const { data: sols = [] } = useSolicitudes(tipo);
  const { data: emps = [] } = useEmpleados();
  const [filtro, setFiltro] = useState("");
  const [dep, setDep] = useState("");
  const empMap = useMemo(() => Object.fromEntries(emps.map((e) => [e.id, e])), [emps]);
  const deps = [...new Set(emps.map((e) => e.departamento))];
  const lista = sols.filter((s) => (!filtro || s.estado === filtro) && (!dep || empMap[s.empleado_id]?.departamento === dep));
  const pend = sols.filter((s) => s.estado === "pendiente" || s.estado === "aprobado_jefe").length;
  const proximas = sols.filter((s) => s.estado === "aprobado" && new Date(s.inicio) > new Date() && new Date(s.inicio).getTime() - Date.now() < 15 * 86400000).length;

  return (
    <div>
      <Encabezado titulo={titulo} descripcion={descripcion}>
        <NuevaSolicitud tipo={tipo} />
      </Encabezado>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Kpi titulo="Solicitudes pendientes" valor={pend} acento={pend > 0} />
        <Kpi titulo="Próximas (15 días)" valor={proximas} />
        <Kpi titulo={tipo === "vacaciones" ? "Días aprobados" : "Horas aprobadas"} valor={
          tipo === "vacaciones"
            ? sols.filter((s) => ["aprobado", "cumplido"].includes(s.estado)).reduce((a, s) => a + Number(s.dias), 0)
            : Math.round(sols.filter((s) => ["aprobado", "cumplido"].includes(s.estado)).reduce((a, s) => a + s.minutos, 0) / 6) / 10
        } />
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        <select className={selectCls + " w-48"} value={filtro} onChange={(e) => setFiltro(e.target.value)}>
          <option value="">Todos los estados</option>
          {Object.entries(estadoSolicitudLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className={selectCls + " w-48"} value={dep} onChange={(e) => setDep(e.target.value)}>
          <option value="">Todos los departamentos</option>
          {deps.map((d) => <option key={d}>{d}</option>)}
        </select>
      </div>
      {tipo === "vacaciones" && <CalendarioVacaciones sols={lista} nombre={(id) => empMap[id]?.nombres ?? ""} />}
      <Tabla>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Funcionario</TableHead><TableHead>Categoría</TableHead><TableHead>Inicio</TableHead><TableHead>Fin</TableHead>
              <TableHead>{tipo === "vacaciones" ? "Días" : "Tiempo"}</TableHead>
              {tipo === "vacaciones" && <TableHead>Saldo</TableHead>}
              <TableHead>Aprobador</TableHead><TableHead>Estado</TableHead><TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {lista.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-medium">{empMap[s.empleado_id]?.nombres}</TableCell>
                <TableCell>{s.categoria}</TableCell>
                <TableCell>{tipo === "vacaciones" ? fmtFecha(s.inicio) : fmtFechaHora(s.inicio)}</TableCell>
                <TableCell>{tipo === "vacaciones" ? fmtFecha(s.fin) : fmtFechaHora(s.fin)}</TableCell>
                <TableCell>{tipo === "vacaciones" ? `${s.dias} d` : `${Math.round(s.minutos / 6) / 10} h`}</TableCell>
                {tipo === "vacaciones" && <TableCell>{empMap[s.empleado_id]?.saldo_vacaciones ?? "Por validar"}</TableCell>}
                <TableCell>{s.aprobador}</TableCell>
                <TableCell><Estado valor={s.estado} label={estadoSolicitudLabel[s.estado]} /></TableCell>
                <TableCell><AccionesSolicitud s={s} /></TableCell>
              </TableRow>
            ))}
            {!lista.length && <TableRow><TableCell colSpan={9} className="py-8 text-center text-muted-foreground">Sin registros</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Tabla>
    </div>
  );
}

export function AccionesSolicitud({ s }: { s: Solicitud }) {
  const inv = useInvalidate();
  const cambiar = async (estado: string) => {
    const { error } = await supabase.from("solicitudes").update({ estado }).eq("id", s.id);
    if (error) { toast.error(error.message); return; }
    toast.success(`Solicitud: ${estadoSolicitudLabel[estado]}`);
    inv();
  };
  const b = (e: string, l: string, v: "default" | "outline" | "destructive" = "outline") => (
    <Button key={e} size="sm" variant={v} onClick={() => cambiar(e)}>{l}</Button>
  );
  const acciones =
    s.estado === "pendiente" || s.estado === "correccion" ? [b("aprobado_jefe", "Aprobar jefe", "default"), b("correccion", "Corregir"), b("rechazado", "Rechazar", "destructive")]
    : s.estado === "aprobado_jefe" ? [b("aprobado", "Verificar TH", "default"), b("rechazado", "Rechazar", "destructive")]
    : s.estado === "aprobado" ? [b("cumplido", "Cumplido"), b("cancelado", "Cancelar")]
    : [];
  const verArchivo = async () => {
    if (!s.archivo_path) return;
    const { data, error } = await supabase.storage.from("respaldos").createSignedUrl(s.archivo_path, 300);
    if (error || !data) { toast.error("No se pudo abrir el archivo"); return; }
    window.open(data.signedUrl, "_blank");
  };
  return (
    <div className="flex justify-end gap-1">
      {s.archivo_path && <Button size="sm" variant="ghost" onClick={verArchivo} title="Ver respaldo"><Paperclip className="h-4 w-4" /></Button>}
      {acciones}
    </div>
  );
}

function NuevaSolicitud({ tipo }: { tipo: Tipo }) {
  const { data: emps = [] } = useEmpleados();
  const inv = useInvalidate();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ empleado_id: "", inicio: "", fin: "", categoria: categorias[tipo][0] ?? "", motivo: "", documento: "", aprobador: "", con_cargo: false });
  const set = (k: string, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));
  const [archivo, setArchivo] = useState<File | null>(null);
  const esVac = tipo === "vacaciones";
  const dias = esVac && f.inicio && f.fin ? diasCalendario(f.inicio, f.fin) : 0;
  const minutos = !esVac && f.inicio && f.fin ? Math.max(0, Math.round((new Date(f.fin).getTime() - new Date(f.inicio).getTime()) / 60000)) : 0;
  const emp = emps.find((e) => e.id === f.empleado_id);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (new Date(f.fin) < new Date(f.inicio)) { toast.error("La fecha de fin debe ser posterior al inicio"); return; }
    if (archivo && archivo.size > 10 * 1024 * 1024) { toast.error("El archivo supera los 10 MB"); return; }
    if (esVac && emp?.saldo_vacaciones != null && dias > Number(emp.saldo_vacaciones)) toast.warning("Los días superan el saldo disponible; requiere revisión.");
    let archivo_path: string | null = null;
    if (archivo) {
      const path = `${f.empleado_id}/${Date.now()}_${archivo.name.replace(/[^\w.-]/g, "_")}`;
      const up = await supabase.storage.from("respaldos").upload(path, archivo);
      if (up.error) { toast.error("No se pudo subir el archivo: " + up.error.message); return; }
      archivo_path = path;
    }
    const { error } = await supabase.from("solicitudes").insert({
      tipo, empleado_id: f.empleado_id,
      inicio: new Date(esVac ? f.inicio + "T00:00:00" : f.inicio).toISOString(),
      fin: new Date(esVac ? f.fin + "T23:59:00" : f.fin).toISOString(),
      dias, minutos, categoria: f.categoria, motivo: f.motivo, documento: f.documento || null, archivo_path,
      aprobador: f.aprobador || emp?.jefe_inmediato || null, con_cargo_vacaciones: f.con_cargo,
    });
    if (error) { toast.error(error.message); return; }
    setArchivo(null);
    toast.success("Solicitud registrada");
    setOpen(false);
    inv();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus className="h-4 w-4" />Nueva solicitud</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Nueva solicitud</DialogTitle></DialogHeader>
        <form onSubmit={guardar} className="grid gap-3">
          <Campo label="Funcionario">
            <select required className={selectCls} value={f.empleado_id} onChange={(e) => set("empleado_id", e.target.value)}>
              <option value="">Seleccione…</option>
              {emps.filter((e) => e.estado === "activo").map((e) => <option key={e.id} value={e.id}>{e.nombres}</option>)}
            </select>
          </Campo>
          {emp && esVac && <p className="text-xs text-muted-foreground">Saldo disponible: {emp.saldo_vacaciones ?? "sin información validada"}</p>}
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Inicio"><Input required type={esVac ? "date" : "datetime-local"} value={f.inicio} onChange={(e) => set("inicio", e.target.value)} /></Campo>
            <Campo label="Fin"><Input required type={esVac ? "date" : "datetime-local"} value={f.fin} onChange={(e) => set("fin", e.target.value)} /></Campo>
          </div>
          <p className="text-sm font-semibold">{esVac ? `Días solicitados: ${dias}` : `Tiempo solicitado: ${minutos} min (${Math.round(minutos / 6) / 10} h)`}</p>
          <Campo label="Categoría">
            <select className={selectCls} value={f.categoria} onChange={(e) => set("categoria", e.target.value)}>
              {categorias[tipo].map((c) => <option key={c}>{c}</option>)}
            </select>
          </Campo>
          <Campo label="Motivo u observación"><Textarea value={f.motivo} onChange={(e) => set("motivo", e.target.value)} /></Campo>
          <Campo label="Documento de respaldo (referencia)"><Input value={f.documento} onChange={(e) => set("documento", e.target.value)} placeholder="Nº de oficio, certificado…" /></Campo>
          <Campo label="Archivo de respaldo (PDF o imagen, máx. 10 MB)"><Input type="file" accept=".pdf,image/*" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} /></Campo>
          <Campo label="Responsable de aprobación"><Input value={f.aprobador} onChange={(e) => set("aprobador", e.target.value)} placeholder={emp?.jefe_inmediato ?? ""} /></Campo>
          {tipo === "permiso_personal" && (
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.con_cargo} onChange={(e) => set("con_cargo", e.target.checked)} />Con cargo a vacaciones</label>
          )}
          <Button>Guardar</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CalendarioVacaciones({ sols, nombre }: { sols: Solicitud[]; nombre: (id: string) => string }) {
  const [mes, setMes] = useState(() => new Date().toISOString().slice(0, 7));
  const [y = 2026, m = 1] = mes.split("-").map(Number);
  const nDias = new Date(y, m, 0).getDate();
  const activas = sols.filter((s) => !["rechazado", "cancelado"].includes(s.estado));
  const filas = [...new Set(activas.map((s) => s.empleado_id))];
  const enDia = (id: string, d: number) => {
    const t = new Date(y, m - 1, d, 12).getTime();
    return activas.find((s) => s.empleado_id === id && new Date(s.inicio).getTime() <= t && new Date(s.fin).getTime() >= t - 12 * 3600000);
  };
  return (
    <div className="mb-4 rounded-md border border-border bg-card p-3">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-lg font-semibold uppercase">Calendario de vacaciones</h3>
        <Input type="month" className="w-44" value={mes} onChange={(e) => setMes(e.target.value)} />
      </div>
      <div className="overflow-x-auto">
        <table className="text-xs">
          <thead><tr><th className="min-w-40 text-left" />{Array.from({ length: nDias }, (_, i) => <th key={i} className="w-6 text-center font-normal text-muted-foreground">{i + 1}</th>)}</tr></thead>
          <tbody>
            {filas.map((id) => (
              <tr key={id}>
                <td className="pr-2 py-0.5">{nombre(id)}</td>
                {Array.from({ length: nDias }, (_, i) => {
                  const s = enDia(id, i + 1);
                  return <td key={i} className="p-0.5"><div className={"h-4 rounded-sm " + (!s ? "bg-muted" : s.estado === "pendiente" || s.estado === "aprobado_jefe" ? "bg-warning" : "bg-primary")} /></td>;
                })}
              </tr>
            ))}
            {!filas.length && <tr><td className="py-3 text-muted-foreground">Sin vacaciones en el filtro</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
