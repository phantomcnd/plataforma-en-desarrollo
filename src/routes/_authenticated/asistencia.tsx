import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Upload, Pencil } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Encabezado, Estado, Tabla, Campo, selectCls, Kpi } from "@/components/sitap/ui";
import { useAsistencias, useEmpleados, useInvalidate, estadoAsistenciaLabel, fmtFecha, hhmm, haceDias, hoy, type Asistencia } from "@/lib/sitap";
import { useAccess } from "@/lib/access";
import { parseCSV, calcularIndicadores } from "@/lib/indicadores";

export const Route = createFileRoute("/_authenticated/asistencia")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { title: "Asistencia y timbres – SITAP" }, { name: "description", content: "Registro, importación y control de timbres." }, { property: "og:title", content: "Asistencia y timbres – SITAP" }, { property: "og:description", content: "Registro, importación y control de timbres." }] }),
  component: AsistenciaPage,
});

type Form = { id?: string; empleado_id: string; fecha: string; entrada_real: string; salida_real: string; almuerzo_salida: string; almuerzo_retorno: string; observaciones: string };

function AsistenciaPage() {
  const [desde, setDesde] = useState(haceDias(14));
  const [hasta, setHasta] = useState(hoy());
  const { data: access } = useAccess();
  const [dep, setDep] = useState("");
  const [page, setPage] = useState(0);
  const [emp, setEmp] = useState("");
  const [est, setEst] = useState("");
  const { data: rows = [] } = useAsistencias(desde, hasta);
  const { data: emps = [] } = useEmpleados();
  const inv = useInvalidate();
  const [form, setForm] = useState<Form | null>(null);
  const empMap = useMemo(() => Object.fromEntries(emps.map((e) => [e.id, e])), [emps]);
  const lista = rows.filter((r) => (!emp || r.empleado_id === emp) && (!est || r.estado === est) && (!dep || empMap[r.empleado_id]?.departamento === dep));
  const ind = calcularIndicadores(lista);

  const abrir = (r?: Asistencia) =>
    setForm(r ? { id: r.id, empleado_id: r.empleado_id, fecha: r.fecha, entrada_real: r.entrada_real?.slice(0, 5) ?? "", salida_real: r.salida_real?.slice(0, 5) ?? "", almuerzo_salida: r.almuerzo_salida?.slice(0, 5) ?? "", almuerzo_retorno: r.almuerzo_retorno?.slice(0, 5) ?? "", observaciones: r.observaciones ?? "" }
      : { empleado_id: "", fecha: hoy(), entrada_real: "", salida_real: "", almuerzo_salida: "", almuerzo_retorno: "", observaciones: "" });

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const { id, ...f } = form;
    if (id && !f.observaciones.trim()) return void toast.error("Toda corrección requiere una observación que la justifique");
    const p = { ...f, entrada_real: f.entrada_real || null, salida_real: f.salida_real || null, almuerzo_salida: f.almuerzo_salida || null, almuerzo_retorno: f.almuerzo_retorno || null };
    const r = id ? await supabase.from("asistencias").update({ ...p, corregido: true }).eq("id", id) : await supabase.from("asistencias").insert({ ...p, fuente: "manual" });
    if (r.error) return void toast.error(r.error.code === "23505" ? "Registro duplicado: ya existe un timbre para ese funcionario y fecha" : r.error.message);
    toast.success(id ? "Corrección registrada (se conserva el original en el historial)" : "Timbre registrado");
    setForm(null);
    inv();
  };

  const importar = async (file: File) => {
    const data = parseCSV(await file.text());
    const porCodigo = Object.fromEntries(emps.map((e) => [e.codigo.toLowerCase(), e.id]));
    const vistos = new Set<string>();
    let dup = 0, err = 0;
    const filas = data.flatMap((d) => {
      const id = porCodigo[(d["codigo"] ?? "").toLowerCase()];
      if (!id || !d["fecha"]) { err++; return []; }
      const k = id + d["fecha"];
      if (vistos.has(k)) { dup++; return []; }
      vistos.add(k);
      return [{ empleado_id: id, fecha: d["fecha"], entrada_real: d["entrada"] || null, salida_real: d["salida"] || null, fuente: "importacion", observaciones: d["observaciones"] || null }];
    });
    const existentes = new Set(rows.map((r) => r.empleado_id + r.fecha));
    const nuevas = filas.filter((f) => { if (existentes.has(f.empleado_id + f.fecha)) { dup++; return false; } return true; });
    if (nuevas.length) {
      const { error } = await supabase.from("asistencias").upsert(nuevas, { onConflict: "empleado_id,fecha", ignoreDuplicates: true });
      if (error) return void toast.error(error.message);
    }
    toast.success(`Importados: ${nuevas.length} · Duplicados omitidos: ${dup} · Filas con error: ${err}`);
    inv();
  };
  const set = (k: keyof Form, v: string) => setForm((p) => (p ? { ...p, [k]: v } : p));

  return (
    <div>
      <Encabezado titulo="Asistencia y timbres" descripcion="Cálculo automático de atrasos, salidas anticipadas y timbres faltantes según el horario asignado.">
        {access?.esTH && <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-secondary">
          <Upload className="h-4 w-4" />Importar CSV
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && importar(e.target.files[0])} />
        </label>}
        {access?.esTH && <Button onClick={() => abrir()}><Plus className="h-4 w-4" />Registrar timbre</Button>}
      </Encabezado>
      <p className="mb-3 text-xs text-muted-foreground">Formato CSV: <code>codigo,fecha,entrada,salida,observaciones</code> (fecha AAAA-MM-DD, horas HH:MM). La integración con reloj biométrico se habilitará en una fase posterior.</p>
      <div className="mb-3 flex flex-wrap gap-2">
        <Input type="date" className="w-40" value={desde} onChange={(e) => setDesde(e.target.value)} />
        <Input type="date" className="w-40" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        <select aria-label="Departamento" className={selectCls + " w-52"} value={dep} onChange={e=>{setDep(e.target.value);setPage(0);}}><option value="">Todos los departamentos</option>{[...new Set(emps.map(e=>e.departamento))].map(d=><option key={d}>{d}</option>)}</select>
        <select className={selectCls + " w-56"} value={emp} onChange={(e) => setEmp(e.target.value)}>
          <option value="">Todos los funcionarios</option>{emps.map((e) => <option key={e.id} value={e.id}>{e.nombres}</option>)}
        </select>
        <select className={selectCls + " w-52"} value={est} onChange={(e) => setEst(e.target.value)}>
          <option value="">Todos los estados</option>{Object.entries(estadoAsistenciaLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Kpi titulo="Registros" valor={ind.registros} />
        <Kpi titulo="Atrasos" valor={ind.atrasos} detalle={`${ind.minutosAtraso} minutos`} acento />
        <Kpi titulo="Incompletos" valor={ind.incompletos} />
        <Kpi titulo="Ausencias por verificar" valor={ind.ausencias} acento />
      </div>
      <Tabla>
        <Table>
          <TableHeader><TableRow>
            <TableHead>Fecha</TableHead><TableHead>Funcionario</TableHead><TableHead>Prog. entrada</TableHead><TableHead>Real entrada</TableHead>
            <TableHead>Prog. salida</TableHead><TableHead>Real salida</TableHead><TableHead>Atraso</TableHead><TableHead>Sal. antic.</TableHead>
            <TableHead>No trab.</TableHead><TableHead>Fuente</TableHead><TableHead>Estado</TableHead><TableHead />
          </TableRow></TableHeader>
          <TableBody>
            {lista.slice(page*50, (page+1)*50).map((r) => (
              <TableRow key={r.id}>
                <TableCell>{fmtFecha(r.fecha)}</TableCell>
                <TableCell className="font-medium">{empMap[r.empleado_id]?.nombres}</TableCell>
                <TableCell>{hhmm(r.entrada_prog)}</TableCell><TableCell>{hhmm(r.entrada_real)}</TableCell>
                <TableCell>{hhmm(r.salida_prog)}</TableCell><TableCell>{hhmm(r.salida_real)}</TableCell>
                <TableCell className={r.min_atraso ? "font-semibold text-accent" : ""}>{r.min_atraso}</TableCell>
                <TableCell>{r.min_salida_anticipada}</TableCell><TableCell>{r.min_no_trabajados}</TableCell>
                <TableCell className="text-xs capitalize">{r.fuente}{r.corregido && " · corregido"}</TableCell>
                <TableCell><Estado valor={r.estado} label={estadoAsistenciaLabel[r.estado]} /></TableCell>
                <TableCell>{access?.esTH && <Button size="icon" variant="ghost" title="Corregir registro" onClick={() => abrir(r)}><Pencil className="h-4 w-4" /></Button>}</TableCell>
              </TableRow>
            ))}
            {!lista.length && <TableRow><TableCell colSpan={12} className="py-8 text-center text-muted-foreground">Sin registros</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Tabla>
      <div className="my-3 flex items-center justify-end gap-3 text-xs text-muted-foreground"><span>{lista.length} registros · Página {page+1}</span><Button variant="outline" size="sm" disabled={page===0} onClick={()=>setPage(page-1)}>Anterior</Button><Button variant="outline" size="sm" disabled={(page+1)*50>=lista.length} onClick={()=>setPage(page+1)}>Siguiente</Button></div>
      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{form?.id ? "Corregir registro" : "Registrar timbre manual"}</DialogTitle></DialogHeader>
          {form && (
            <form onSubmit={guardar} className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><Campo label="Funcionario">
                <select required disabled={!!form.id} className={selectCls} value={form.empleado_id} onChange={(e) => set("empleado_id", e.target.value)}>
                  <option value="">Seleccione…</option>{emps.filter((e) => e.estado === "activo").map((e) => <option key={e.id} value={e.id}>{e.nombres}</option>)}
                </select>
              </Campo></div>
              <div className="col-span-2"><Campo label="Fecha"><Input required disabled={!!form.id} type="date" value={form.fecha} onChange={(e) => set("fecha", e.target.value)} /></Campo></div>
              <Campo label="Entrada"><Input type="time" value={form.entrada_real} onChange={(e) => set("entrada_real", e.target.value)} /></Campo>
              <Campo label="Salida"><Input type="time" value={form.salida_real} onChange={(e) => set("salida_real", e.target.value)} /></Campo>
              <Campo label="Salida almuerzo"><Input type="time" value={form.almuerzo_salida} onChange={(e) => set("almuerzo_salida", e.target.value)} /></Campo>
              <Campo label="Retorno almuerzo"><Input type="time" value={form.almuerzo_retorno} onChange={(e) => set("almuerzo_retorno", e.target.value)} /></Campo>
              <div className="col-span-2"><Campo label={form.id ? "Motivo de la corrección (obligatorio)" : "Observaciones"}><Textarea value={form.observaciones} onChange={(e) => set("observaciones", e.target.value)} /></Campo></div>
              <Button className="col-span-2">Guardar</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
