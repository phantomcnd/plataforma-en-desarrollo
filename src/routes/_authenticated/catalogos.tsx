import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAccess } from "@/lib/access";
import { Encabezado, Tabla, Campo } from "@/components/sitap/ui";
import { useHorarios, useInvalidate, hhmm } from "@/lib/sitap";

export const Route = createFileRoute("/_authenticated/catalogos")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { title: "Catálogos – SITAP" }, { name: "description", content: "Horarios y tolerancias por régimen laboral." }, { property: "og:title", content: "Catálogos – SITAP" }, { property: "og:description", content: "Horarios y tolerancias por régimen laboral." }] }),
  component: Catalogos,
});

function Catalogos() {
  const { data: access, isPending } = useAccess();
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
    if (error) return void toast.error(error.message);
    toast.success("Tolerancia actualizada");
    inv();
  };
  if (isPending) return <p>Cargando acceso…</p>;
  if (!access?.esTH) return <p role="alert">Esta pantalla es solo de Talento Humano o del Administrador.</p>;
  return (
    <div>
      <Encabezado titulo="Catálogos" descripcion="Horarios y tolerancias por régimen laboral." />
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
    </div>
  );
}
