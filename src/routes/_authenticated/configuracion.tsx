import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useQuery } from "@tanstack/react-query";
import { useAccess, rolLabel, type Rol } from "@/lib/access";
import { useEmpleados } from "@/lib/sitap";
import { Encabezado, Tabla, Campo, selectCls } from "@/components/sitap/ui";
import { useHorarios, useInvalidate, hhmm } from "@/lib/sitap";

export const Route = createFileRoute("/_authenticated/configuracion")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { title: "Usuarios y configuración – SITAP" }, { name: "description", content: "Horarios, tolerancias y reglas de cálculo." }, { property: "og:title", content: "Usuarios y configuración – SITAP" }, { property: "og:description", content: "Horarios, tolerancias y reglas de cálculo." }] }),
  component: Config,
});

function Config() {
  const { data: access, isPending } = useAccess();
  const { data: emps = [] } = useEmpleados();
  const { data: usuarios = [], refetch } = useQuery({ queryKey: ["usuarios-sitap"], enabled: !!access?.esTH, queryFn: async()=>{ const { data,error } = await supabase.rpc("listar_usuarios_sitap"); if(error) throw error; return data; } });
  const { data: hors = [] } = useHorarios();
  const inv = useInvalidate();
  const [f, setF] = useState({ nombre: "", regimen: "LOSEP", hora_entrada: "08:00", hora_salida: "17:00", tolerancia_min: "0" });
  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("horarios").insert({ ...f, tolerancia_min: Number(f.tolerancia_min) });
    if (error) return void toast.error(error.message);
    toast.success("Horario creado");
    inv();
  };
  const actualizar = async (id: string, tolerancia_min: number) => {
    if (!Number.isInteger(tolerancia_min) || tolerancia_min < 0) return void toast.error("Ingrese minutos enteros no negativos");
    const { error } = await supabase.from("horarios").update({ tolerancia_min }).eq("id", id);
    if(error) return void toast.error(error.message);
    toast.success("Tolerancia actualizada");
    inv();
  };
  if (isPending) return <p>Cargando acceso…</p>;
  if (!access?.esTH) return <p role="alert">Acceso reservado a Talento Humano.</p>;
  const asignar = async (usuario: string, rol: Rol, empleado: string | null) => { const {error} = await supabase.rpc("asignar_usuario_sitap", { _usuario:usuario, _rol:rol, ...(empleado ? { _empleado:empleado } : {}) }); if(error) return void toast.error(error.message); toast.success("Acceso actualizado"); refetch(); inv(); };
  return (
    <div>
      <Encabezado titulo="Usuarios y configuración" descripcion="Horarios, tolerancias por régimen laboral y acceso." />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h2 className="mb-2 text-xl font-semibold uppercase">Horarios y tolerancias</h2>
          <Tabla><Table>
            <TableHeader><TableRow><TableHead>Nombre</TableHead><TableHead>Régimen</TableHead><TableHead>Entrada</TableHead><TableHead>Salida</TableHead><TableHead>Tolerancia (min)</TableHead></TableRow></TableHeader>
            <TableBody>{hors.map((h) => (
              <TableRow key={h.id}>
                <TableCell className="font-medium">{h.nombre}</TableCell><TableCell>{h.regimen}</TableCell>
                <TableCell>{hhmm(h.hora_entrada)}</TableCell><TableCell>{hhmm(h.hora_salida)}{h.hora_salida <= h.hora_entrada && " (+1 día)"}</TableCell>
                <TableCell><Input type="number" min={0} className="w-20" defaultValue={h.tolerancia_min} onBlur={(e) => Number(e.target.value) !== h.tolerancia_min && actualizar(h.id, Number(e.target.value))} /></TableCell>
              </TableRow>
            ))}</TableBody>
          </Table></Tabla>
          <p className="mt-2 text-xs text-muted-foreground">Las tolerancias aplican a nuevos registros y correcciones. No se establecen sanciones automáticas.</p>
        </div>
        <form onSubmit={crear} className="space-y-3 rounded-md border border-border bg-card p-4">
          <h2 className="text-xl font-semibold uppercase">Nuevo horario</h2>
          <Campo label="Nombre"><Input required value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></Campo>
          <Campo label="Régimen laboral"><Input value={f.regimen} onChange={(e) => setF({ ...f, regimen: e.target.value })} /></Campo>
          <div className="grid grid-cols-2 gap-2">
            <Campo label="Entrada"><Input type="time" value={f.hora_entrada} onChange={(e) => setF({ ...f, hora_entrada: e.target.value })} /></Campo>
            <Campo label="Salida"><Input type="time" value={f.hora_salida} onChange={(e) => setF({ ...f, hora_salida: e.target.value })} /></Campo>
          </div>
          <Campo label="Tolerancia (min)"><Input type="number" min={0} value={f.tolerancia_min} onChange={(e) => setF({ ...f, tolerancia_min: e.target.value })} /></Campo>
          <Button className="w-full">Crear horario</Button>
        </form>
      </div>
      <div className="mt-6 rounded-md border border-border bg-card p-4 text-sm">
        <h2 className="mb-1 text-xl font-semibold uppercase">Usuarios</h2>
        <p className="mb-3 text-muted-foreground">Las cuentas nuevas ingresan como funcionario sin datos hasta su vinculación. Los jefes revisan todas las solicitudes; Talento Humano realiza la verificación final.</p>
        <Tabla><Table><TableHeader><TableRow><TableHead>Cuenta</TableHead><TableHead>Rol</TableHead><TableHead>Funcionario vinculado</TableHead></TableRow></TableHeader><TableBody>{usuarios.map(u=><TableRow key={u.usuario}><TableCell>{u.correo}</TableCell><TableCell><select aria-label={`Rol de ${u.correo}`} className={selectCls} value={u.rol} onChange={e=>asignar(u.usuario,e.target.value as Rol,u.empleado)}>{Object.entries(rolLabel).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></TableCell><TableCell><select aria-label={`Funcionario de ${u.correo}`} className={selectCls} value={u.empleado??""} onChange={e=>asignar(u.usuario,u.rol as Rol,e.target.value||null)}><option value="">Sin vinculación</option>{emps.map(e=><option key={e.id} value={e.id}>{e.nombres}</option>)}</select></TableCell></TableRow>)}</TableBody></Table></Tabla>
      </div>
    </div>
  );
}
