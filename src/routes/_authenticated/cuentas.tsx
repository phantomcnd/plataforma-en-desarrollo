import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAccess, rolLabel, type Rol } from "@/lib/access";
import { useEmpleados, useInvalidate } from "@/lib/sitap";
import { Encabezado, Tabla, selectCls } from "@/components/sitap/ui";

export const Route = createFileRoute("/_authenticated/cuentas")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { title: "Cuentas y roles – SITAP" }, { name: "description", content: "Roles de las cuentas y su vinculación con fichas." }, { property: "og:title", content: "Cuentas y roles – SITAP" }, { property: "og:description", content: "Roles de las cuentas y su vinculación con fichas." }] }),
  component: Cuentas,
});

function Cuentas() {
  const { data: access, isPending } = useAccess();
  const { data: emps = [] } = useEmpleados();
  const inv = useInvalidate();
  const { data: usuarios = [], refetch } = useQuery({ queryKey: ["usuarios-sitap"], enabled: !!access?.esAdmin, queryFn: async () => { const { data, error } = await supabase.rpc("listar_usuarios_sitap"); if (error) throw error; return data; } });
  if (isPending) return <p>Cargando acceso…</p>;
  if (!access?.esAdmin) return <p role="alert">Esta pantalla es solo del Administrador.</p>;
  const asignar = async (usuario: string, rol: Rol, empleado: string | null) => { const { error } = await supabase.rpc("asignar_usuario_sitap", { _usuario: usuario, _rol: rol, ...(empleado ? { _empleado: empleado } : {}) }); if (error) return void toast.error(error.message); toast.success("Acceso actualizado"); refetch(); inv(); };
  return (
    <div>
      <Encabezado titulo="Cuentas y roles" descripcion="Rol de cada cuenta y su vinculación con una ficha." />
      <div className="rounded-md border border-border bg-card p-4 text-sm">
        <p className="mb-3 text-muted-foreground">Las cuentas nuevas ingresan como funcionario sin datos hasta su vinculación. Cada cuenta tiene un solo rol. Los jefes revisan todas las solicitudes; Talento Humano realiza la verificación final.</p>
        <Tabla><Table><TableHeader><TableRow><TableHead>Cuenta</TableHead><TableHead>Rol</TableHead><TableHead>Funcionario vinculado</TableHead></TableRow></TableHeader><TableBody>{usuarios.map(u => <TableRow key={u.usuario}><TableCell>{u.correo}</TableCell><TableCell><select aria-label={`Rol de ${u.correo}`} className={selectCls} value={u.rol} onChange={e => asignar(u.usuario, e.target.value as Rol, u.empleado)}>{Object.entries(rolLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></TableCell><TableCell><select aria-label={`Funcionario de ${u.correo}`} className={selectCls} value={u.empleado ?? ""} onChange={e => asignar(u.usuario, u.rol as Rol, e.target.value || null)}><option value="">Sin vinculación</option>{emps.map(e => <option key={e.id} value={e.id}>{e.nombres}</option>)}</select></TableCell></TableRow>)}</TableBody></Table></Tabla>
      </div>
    </div>
  );
}
