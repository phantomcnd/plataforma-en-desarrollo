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
import { Agenda } from "./Agenda";
import { useAccess, accionesPermitidas } from "@/lib/access";
import { intersecta } from "@/lib/dashboard";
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
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const empMap = useMemo(() => Object.fromEntries(emps.map((e) => [e.id, e])), [emps]);
  const deps = [...new Set(emps.map((e) => e.departamento))];
  const lista = sols.filter((s) => (!filtro || s.estado === filtro) && (!dep || empMap[s.empleado_id]?.departamento === dep) && intersecta(s.inicio, s.fin, desde || "2000-01-01", hasta || "2099-12-31"));
  const pend = lista.filter((s) => s.estado === "pendiente" || s.estado === "aprobado_jefe").length;
  const proximas = lista.filter((s) => s.estado === "aprobado" && new Date(s.inicio) > new Date() && new Date(s.inicio).getTime() - Date.now() < 15 * 86400000).length;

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
        <Input aria-label="Desde" type="date" className="w-40" value={desde} onChange={e=>setDesde(e.target.value)} />
        <Input aria-label="Hasta" type="date" className="w-40" value={hasta} onChange={e=>setHasta(e.target.value)} />
        <select className={selectCls + " w-48"} value={filtro} onChange={(e) => setFiltro(e.target.value)}>
          <option value="">Todos los estados</option>
          {Object.entries(estadoSolicitudLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className={selectCls + " w-48"} value={dep} onChange={(e) => setDep(e.target.value)}>
          <option value="">Todos los departamentos</option>
          {deps.map((d) => <option key={d}>{d}</option>)}
        </select>
      </div>
      <div className="mb-6 max-w-xl"><Agenda sols={lista} nombre={(id) => empMap[id]?.nombres ?? ""} /></div>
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
  const { data: access } = useAccess();
  const [busy, setBusy] = useState(false);
  const cambiar = async (estado: string) => {
    if (busy) return;
    setBusy(true);
    const { data, error } = await supabase.from("solicitudes").update({ estado }).eq("id", s.id).eq("estado", s.estado).select("id");
    setBusy(false);
    if (!error && !data?.length) { toast.error("La solicitud cambió. Actualice los datos."); inv(); return; }
    if (error) { toast.error(error.message); return; }
    toast.success(`Solicitud: ${estadoSolicitudLabel[estado]}`);
    inv();
  };
  const b = (e: string, l: string, v: "default" | "outline" | "destructive" = "outline") => (
    <Button key={e} size="sm" variant={v} disabled={busy} onClick={() => cambiar(e)}>{l}</Button>
  );
  const labels: Record<string,string> = { aprobado_jefe: "Aprobar jefe", correccion: "Corregir", rechazado: "Rechazar", aprobado: "Verificar TH", cumplido: "Cumplido", cancelado: "Cancelar" };
  const acciones = access ? accionesPermitidas(access.rol, s.estado).map(e => b(e, labels[e] ?? e, e === "rechazado" ? "destructive" : e.startsWith("aprobado") ? "default" : "outline")) : [];
  const verArchivo = async () => {
    if (!s.archivo_path) return;
    const { data, error } = await supabase.storage.from("respaldos").createSignedUrl(s.archivo_path, 300);
    if (error || !data) { toast.error("No se pudo abrir el archivo"); return; }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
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
  const [guardando, setGuardando] = useState(false);
  const esVac = tipo === "vacaciones";
  const dias = esVac && f.inicio && f.fin ? diasCalendario(f.inicio, f.fin) : 0;
  const minutos = !esVac && f.inicio && f.fin ? Math.max(0, Math.round((new Date(f.fin).getTime() - new Date(f.inicio).getTime()) / 60000)) : 0;
  const emp = emps.find((e) => e.id === f.empleado_id);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (new Date(f.fin) < new Date(f.inicio)) { toast.error("La fecha de fin debe ser posterior al inicio"); return; }
    if (archivo && archivo.type !== "application/pdf" && !archivo.type.startsWith("image/")) { toast.error("Adjunte un PDF o una imagen"); return; }
    if (archivo && archivo.size > 10 * 1024 * 1024) { toast.error("El archivo supera los 10 MB"); return; }
    if (esVac && emp?.saldo_vacaciones != null && dias > Number(emp.saldo_vacaciones)) toast.warning("Los días superan el saldo disponible; requiere revisión.");
    if (guardando) return;
    setGuardando(true);
    let archivo_path: string | null = null;
    if (archivo) {
      const path = `${f.empleado_id}/${Date.now()}_${archivo.name.replace(/[^\w.-]/g, "_")}`;
      const up = await supabase.storage.from("respaldos").upload(path, archivo);
      if (up.error) { setGuardando(false); toast.error("No se pudo subir el archivo: " + up.error.message); return; }
      archivo_path = path;
    }
    const { error } = await supabase.from("solicitudes").insert({
      tipo, empleado_id: f.empleado_id,
      inicio: new Date(esVac ? f.inicio + "T00:00:00" : f.inicio).toISOString(),
      fin: new Date(esVac ? f.fin + "T23:59:00" : f.fin).toISOString(),
      dias, minutos, categoria: f.categoria, motivo: f.motivo, documento: f.documento || null, archivo_path,
      aprobador: f.aprobador || emp?.jefe_inmediato || null, con_cargo_vacaciones: f.con_cargo,
    });
    setGuardando(false);
    if (error) { if (archivo_path) await supabase.storage.from("respaldos").remove([archivo_path]); toast.error(error.message); return; }
    setF({ empleado_id: "", inicio: "", fin: "", categoria: categorias[tipo][0] ?? "", motivo: "", documento: "", aprobador: "", con_cargo: false });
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
          <Button disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
