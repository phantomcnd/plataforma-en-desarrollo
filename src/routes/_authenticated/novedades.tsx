import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Encabezado, Estado, Tabla, Campo, selectCls } from "@/components/sitap/ui";
import { useAccess } from "@/lib/access";
import { useEmpleados, useNovedades, useInvalidate, fmtFecha, hoy } from "@/lib/sitap";

export const Route = createFileRoute("/_authenticated/novedades")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { title: "Registro de novedades – SITAP" }, { name: "description", content: "Enfermedades, calamidades, faltas y otras novedades." }, { property: "og:title", content: "Registro de novedades – SITAP" }, { property: "og:description", content: "Enfermedades, calamidades, faltas y otras novedades." }] }),
  component: Novedades,
});

const TIPOS = ["Enfermedad", "Calamidad doméstica", "Maternidad / paternidad", "Falta injustificada", "Olvido de timbre", "Licencia con remuneración", "Licencia sin remuneración", "Otro"];

function Novedades() {
  const { data: nov = [] } = useNovedades();
  const { data: emps = [] } = useEmpleados();
  const inv = useInvalidate();
  const empMap = Object.fromEntries(emps.map((e) => [e.id, e.nombres]));
  const { data: access } = useAccess();
  const [desde,setDesde] = useState("");
  const [hasta,setHasta] = useState("");
  const [dep,setDep] = useState("");
  const lista = nov.filter(n=>(!desde || n.fecha>=desde) && (!hasta || n.fecha<=hasta) && (!dep || emps.find(e=>e.id===n.empleado_id)?.departamento===dep));
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ empleado_id: "", fecha: hoy(), tipo: TIPOS[0] ?? "Otro", descripcion: "", minutos: "480", justificada: false });

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("novedades").insert({ ...f, minutos: Number(f.minutos) });
    if (error) return void toast.error(error.message);
    toast.success("Novedad registrada");
    setOpen(false);
    inv();
  };
  const cambiar = async (id: string, estado: string) => {
    const {error} = await supabase.from("novedades").update({ estado, justificada: estado === "aprobado" }).eq("id", id);
    if(error) return void toast.error(error.message);
    toast.success("Novedad actualizada");
    inv();
  };

  return (
    <div>
      <Encabezado titulo="Registro de novedades" descripcion="Eventos que afectan la asistencia del personal.">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button><Plus className="h-4 w-4" />Nueva novedad</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Nueva novedad</DialogTitle></DialogHeader>
            <form onSubmit={guardar} className="grid gap-3">
              <Campo label="Funcionario">
                <select required className={selectCls} value={f.empleado_id} onChange={(e) => setF({ ...f, empleado_id: e.target.value })}>
                  <option value="">Seleccione…</option>{emps.map((e) => <option key={e.id} value={e.id}>{e.nombres}</option>)}
                </select>
              </Campo>
              <div className="grid grid-cols-2 gap-3">
                <Campo label="Fecha"><Input type="date" required value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></Campo>
                <Campo label="Minutos afectados"><Input type="number" min={0} value={f.minutos} onChange={(e) => setF({ ...f, minutos: e.target.value })} /></Campo>
              </div>
              <Campo label="Tipo">
                <select className={selectCls} value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>{TIPOS.map((t) => <option key={t}>{t}</option>)}</select>
              </Campo>
              <Campo label="Descripción"><Textarea value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></Campo>
              <Button>Guardar</Button>
            </form>
          </DialogContent>
        </Dialog>
      </Encabezado>
      <div className="mb-4 flex flex-wrap gap-2"><Input aria-label="Desde" type="date" className="w-40" value={desde} onChange={e=>setDesde(e.target.value)} /><Input aria-label="Hasta" type="date" className="w-40" value={hasta} onChange={e=>setHasta(e.target.value)} /><select aria-label="Departamento" className={selectCls+" w-52"} value={dep} onChange={e=>setDep(e.target.value)}><option value="">Todos los departamentos</option>{[...new Set(emps.map(e=>e.departamento))].map(d=><option key={d}>{d}</option>)}</select></div>
      <Tabla>
        <Table>
          <TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Funcionario</TableHead><TableHead>Tipo</TableHead><TableHead>Descripción</TableHead><TableHead>Minutos</TableHead><TableHead>Estado</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {lista.map((n) => (
              <TableRow key={n.id}>
                <TableCell>{fmtFecha(n.fecha)}</TableCell><TableCell className="font-medium">{empMap[n.empleado_id]}</TableCell>
                <TableCell>{n.tipo}</TableCell><TableCell>{n.descripcion}</TableCell><TableCell>{n.minutos}</TableCell>
                <TableCell><Estado valor={n.estado} label={n.estado === "aprobado" ? "Justificada" : n.estado === "rechazado" ? "No justificada" : "Pendiente"} /></TableCell>
                <TableCell>{access?.esTH && n.estado === "pendiente" && <div className="flex gap-1">
                  <Button size="sm" onClick={() => cambiar(n.id, "aprobado")}>Justificar</Button>
                  <Button size="sm" variant="destructive" onClick={() => cambiar(n.id, "rechazado")}>Rechazar</Button>
                </div>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Tabla>
    </div>
  );
}
