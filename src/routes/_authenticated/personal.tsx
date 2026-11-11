import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Eye, EyeOff, Upload } from "lucide-react";
import { CargaPersonal } from "@/components/sitap/CargaPersonal";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Encabezado, Estado, Tabla, Campo, selectCls } from "@/components/sitap/ui";
import { useAccess } from "@/lib/access";
import { useEmpleados, useHorarios, useInvalidate, fmtFecha, type Empleado } from "@/lib/sitap";

export const Route = createFileRoute("/_authenticated/personal")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { title: "Gestión del personal – SITAP" }, { name: "description", content: "Registro y expediente de funcionarios." }, { property: "og:title", content: "Gestión del personal – SITAP" }, { property: "og:description", content: "Registro y expediente de funcionarios." }] }),
  component: Personal,
});

const vacio = { codigo: "", nombres: "", identificacion: "", cargo: "", departamento: "", tipo_personal: "administrativo", horario_id: "", fecha_ingreso: "", estado: "activo", correo: "", jefe_inmediato: "", regimen: "LOSEP", saldo_vacaciones: "" };

function Personal() {
  const { data: emps = [] } = useEmpleados();
  const { data: hors = [] } = useHorarios();
  const inv = useInvalidate();
  const { data: access } = useAccess();
  const [dep,setDep] = useState("");
  const [estado,setEstado] = useState("");
  const [q, setQ] = useState("");
  const [verId, setVerId] = useState(false);
  const [carga, setCarga] = useState(false);
  const [edit, setEdit] = useState<null | (typeof vacio & { id?: string })>(null);
  const horMap = Object.fromEntries(hors.map((h) => [h.id, h.nombre]));
  const lista = emps.filter((e) => (e.nombres + e.codigo + e.departamento + e.cargo).toLowerCase().includes(q.toLowerCase()) && (!dep || e.departamento===dep) && (!estado || e.estado===estado));

  const abrir = (e?: Empleado) =>
    setEdit(e ? { ...vacio, ...Object.fromEntries(Object.entries(e).map(([k, v]) => [k, v ?? ""])) } as typeof vacio & { id: string } : { ...vacio });

  const guardar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!edit) return;
    const { id, ...d } = edit;
    const dup = emps.find((e) => e.id !== id && (e.codigo === d.codigo || e.identificacion === d.identificacion));
    if (dup) return void toast.error(`Ya existe un funcionario con ese código o identificación (${dup.nombres})`);
    const payload = { ...d, horario_id: d.horario_id || null, saldo_vacaciones: d.saldo_vacaciones === "" ? null : Number(d.saldo_vacaciones), updated_at: new Date().toISOString() };
    const r = id ? await supabase.from("empleados").update(payload).eq("id", id) : await supabase.from("empleados").insert(payload);
    if (r.error) return void toast.error(r.error.message);
    toast.success("Funcionario guardado");
    setEdit(null);
    inv();
  };
  const toggle = async (e: Empleado) => {
    const {error} = await supabase.from("empleados").update({ estado: e.estado === "activo" ? "inactivo" : "activo" }).eq("id", e.id);
    if(error) return void toast.error(error.message);
    inv();
  };
  const set = (k: string, v: string) => setEdit((p) => (p ? { ...p, [k]: v } : p));
  const mask = (s: string) => (verId ? s : s.slice(0, 3) + "•••••" + s.slice(-2));

  return (
    <div>
      <Encabezado titulo="Gestión del personal" descripcion={`${emps.filter((e) => e.estado === "activo").length} funcionarios activos`}>
        <Button variant="outline" onClick={() => setVerId(!verId)}>{verId ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}Identificación</Button>
        {access?.esTH && <Button onClick={() => abrir()}><Plus className="h-4 w-4" />Nuevo funcionario</Button>}
        {access?.esTH && <Button variant="outline" onClick={() => setCarga(true)}><Upload className="h-4 w-4" />Carga masiva</Button>}
      </Encabezado>
      <Input className="mb-3 max-w-sm" placeholder="Buscar por nombre, código, cargo o departamento…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="mb-4 flex flex-wrap gap-2"><select aria-label="Departamento" className={selectCls+" w-52"} value={dep} onChange={e=>setDep(e.target.value)}><option value="">Todos los departamentos</option>{[...new Set(emps.map(e=>e.departamento))].map(d=><option key={d}>{d}</option>)}</select><select className={selectCls+" w-40"} value={estado} onChange={e=>setEstado(e.target.value)}><option value="">Todos los estados</option><option value="activo">Activos</option><option value="inactivo">Inactivos</option></select></div>
      <Tabla>
        <Table>
          <TableHeader><TableRow>
            <TableHead>Código</TableHead><TableHead>Nombres</TableHead><TableHead>Identificación</TableHead><TableHead>Cargo</TableHead>
            <TableHead>Departamento</TableHead><TableHead>Tipo</TableHead><TableHead>Horario</TableHead><TableHead>Ingreso</TableHead><TableHead>Estado</TableHead><TableHead />
          </TableRow></TableHeader>
          <TableBody>
            {lista.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="font-mono text-xs">{e.codigo}</TableCell>
                <TableCell className="font-medium"><Link to="/personal/$id" params={{ id: e.id }} className="text-primary underline-offset-2 hover:underline">{e.nombres}</Link></TableCell>
                <TableCell className="font-mono text-xs">{mask(e.identificacion)}</TableCell>
                <TableCell>{e.cargo}</TableCell><TableCell>{e.departamento}</TableCell>
                <TableCell className="capitalize">{e.tipo_personal}</TableCell>
                <TableCell className="text-xs">{e.horario_id ? horMap[e.horario_id] : "—"}</TableCell>
                <TableCell>{fmtFecha(e.fecha_ingreso)}</TableCell>
                <TableCell><Button variant="ghost" size="sm" disabled={!access?.esTH} onClick={() => toggle(e)}><Estado valor={e.estado} label={e.estado === "activo" ? "Activo" : "Inactivo"} /></Button></TableCell>
                <TableCell>{access?.esTH && <Button size="icon" variant="ghost" title="Editar funcionario" onClick={() => abrir(e)}><Pencil className="h-4 w-4" /></Button>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Tabla>
      {access?.esTH && carga && <CargaPersonal open={carga} onClose={() => setCarga(false)} />}
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{edit?.id ? "Editar funcionario" : "Nuevo funcionario"}</DialogTitle></DialogHeader>
          {edit && (
            <form onSubmit={guardar} className="grid gap-3 sm:grid-cols-2">
              <Campo label="Código único"><Input required value={edit.codigo} onChange={(e) => set("codigo", e.target.value)} /></Campo>
              <Campo label="Nombres y apellidos"><Input required value={edit.nombres} onChange={(e) => set("nombres", e.target.value)} /></Campo>
              <Campo label="Nº identificación"><Input required value={edit.identificacion} onChange={(e) => set("identificacion", e.target.value)} /></Campo>
              <Campo label="Cargo"><Input required value={edit.cargo} onChange={(e) => set("cargo", e.target.value)} /></Campo>
              <Campo label="Unidad / departamento"><Input required value={edit.departamento} onChange={(e) => set("departamento", e.target.value)} /></Campo>
              <Campo label="Tipo de personal">
                <select className={selectCls} value={edit.tipo_personal} onChange={(e) => set("tipo_personal", e.target.value)}>
                  <option value="operativo">Operativo</option><option value="administrativo">Administrativo</option><option value="servicios">Servicios</option>
                </select>
              </Campo>
              <Campo label="Jornada / horario">
                <select className={selectCls} value={edit.horario_id} onChange={(e) => set("horario_id", e.target.value)}>
                  <option value="">Sin asignar</option>{hors.map((h) => <option key={h.id} value={h.id}>{h.nombre}</option>)}
                </select>
              </Campo>
              <Campo label="Fecha de ingreso"><Input required type="date" value={edit.fecha_ingreso} onChange={(e) => set("fecha_ingreso", e.target.value)} /></Campo>
              <Campo label="Correo institucional"><Input type="email" value={edit.correo} onChange={(e) => set("correo", e.target.value)} /></Campo>
              <Campo label="Jefe inmediato"><Input value={edit.jefe_inmediato} onChange={(e) => set("jefe_inmediato", e.target.value)} /></Campo>
              <Campo label="Régimen laboral"><Input value={edit.regimen} onChange={(e) => set("regimen", e.target.value)} /></Campo>
              <Campo label="Saldo de vacaciones (días validados)"><Input type="number" step="0.5" value={edit.saldo_vacaciones} onChange={(e) => set("saldo_vacaciones", e.target.value)} /></Campo>
              <Button className="sm:col-span-2">Guardar</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
