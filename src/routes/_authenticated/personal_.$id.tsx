import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Encabezado, Estado, Kpi, Tabla } from "@/components/sitap/ui";
import { estadoAsistenciaLabel, estadoSolicitudLabel, tipoSolicitudLabel, fmtFecha, fmtFechaHora, hhmm } from "@/lib/sitap";
import { calcularIndicadores } from "@/lib/indicadores";

export const Route = createFileRoute("/_authenticated/personal_/$id")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { title: "Expediente digital – SITAP" }, { name: "description", content: "Historial del funcionario." }, { property: "og:title", content: "Expediente digital – SITAP" }, { property: "og:description", content: "Historial del funcionario." }] }),
  component: Expediente,
});

function Expediente() {
  const { id } = Route.useParams();
  const { data } = useQuery({
    queryKey: ["expediente", id],
    queryFn: async () => {
      const [e, a, s, n, h] = await Promise.all([
        supabase.from("empleados").select("*").eq("id", id).single(),
        supabase.from("asistencias").select("*").eq("empleado_id", id).order("fecha", { ascending: false }),
        supabase.from("solicitudes").select("*").eq("empleado_id", id).order("inicio", { ascending: false }),
        supabase.from("novedades").select("*").eq("empleado_id", id).order("fecha", { ascending: false }),
        supabase.from("historial").select("*").eq("registro_id", id).order("creado", { ascending: false }),
      ]);
      return { e: e.data, a: a.data ?? [], s: s.data ?? [], n: n.data ?? [], h: h.data ?? [] };
    },
  });
  if (!data?.e) return <p className="text-muted-foreground">Cargando…</p>;
  const { e, a, s, n, h } = data;
  const ind = calcularIndicadores(a);
  return (
    <div>
      <Link to="/personal" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground"><ArrowLeft className="h-4 w-4" />Volver</Link>
      <Encabezado titulo={e.nombres} descripcion={`${e.codigo} · ${e.cargo} · ${e.departamento} · Jefe: ${e.jefe_inmediato ?? "—"}`}>
        <Estado valor={e.estado} label={e.estado} />
      </Encabezado>
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Kpi titulo="Saldo vacaciones" valor={e.saldo_vacaciones ?? "Por validar"} />
        <Kpi titulo="Atrasos" valor={ind.atrasos} detalle={`${ind.minutosAtraso} min`} acento />
        <Kpi titulo="Horas no trabajadas" valor={ind.horasNoTrabajadas} />
        <Kpi titulo="Ausentismo" valor={`${ind.tasaAusentismo}%`} />
      </div>
      <Tabs defaultValue="laboral">
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="laboral">Ficha laboral</TabsTrigger>
          <TabsTrigger value="asis">Asistencia</TabsTrigger><TabsTrigger value="sol">Vacaciones y permisos</TabsTrigger>
          <TabsTrigger value="nov">Novedades</TabsTrigger><TabsTrigger value="hist">Historial de cambios</TabsTrigger>
        </TabsList>
        <TabsContent value="laboral"><dl className="grid gap-x-6 gap-y-4 border-y border-border py-5 sm:grid-cols-2 lg:grid-cols-3">{[
          ["Código", e.codigo], ["Identificación", e.identificacion], ["Cargo", e.cargo], ["Departamento", e.departamento],
          ["Tipo de personal", e.tipo_personal], ["Fecha de ingreso", fmtFecha(e.fecha_ingreso)], ["Correo institucional", e.correo],
          ["Jefe inmediato", e.jefe_inmediato], ["Régimen laboral", e.regimen], ["Estado", e.estado], ["Saldo validado (días)", e.saldo_vacaciones],
        ].map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words text-sm font-medium">{value ?? "—"}</dd></div>)}</dl></TabsContent>
        <TabsContent value="asis"><Tabla><Table>
          <TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Entrada</TableHead><TableHead>Salida</TableHead><TableHead>Atraso</TableHead><TableHead>Estado</TableHead></TableRow></TableHeader>
          <TableBody>{a.map((r) => <TableRow key={r.id}><TableCell>{fmtFecha(r.fecha)}</TableCell><TableCell>{hhmm(r.entrada_real)}</TableCell><TableCell>{hhmm(r.salida_real)}</TableCell><TableCell>{r.min_atraso} min</TableCell><TableCell><Estado valor={r.estado} label={estadoAsistenciaLabel[r.estado]} /></TableCell></TableRow>)}</TableBody>
        </Table></Tabla></TabsContent>
        <TabsContent value="sol"><Tabla><Table>
          <TableHeader><TableRow><TableHead>Tipo</TableHead><TableHead>Inicio</TableHead><TableHead>Fin</TableHead><TableHead>Motivo</TableHead><TableHead>Estado</TableHead></TableRow></TableHeader>
          <TableBody>{s.map((r) => <TableRow key={r.id}><TableCell>{tipoSolicitudLabel[r.tipo]}</TableCell><TableCell>{fmtFechaHora(r.inicio)}</TableCell><TableCell>{fmtFechaHora(r.fin)}</TableCell><TableCell>{r.motivo}</TableCell><TableCell><Estado valor={r.estado} label={estadoSolicitudLabel[r.estado]} /></TableCell></TableRow>)}</TableBody>
        </Table></Tabla></TabsContent>
        <TabsContent value="nov"><Tabla><Table>
          <TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Tipo</TableHead><TableHead>Descripción</TableHead><TableHead>Estado</TableHead></TableRow></TableHeader>
          <TableBody>{n.map((r) => <TableRow key={r.id}><TableCell>{fmtFecha(r.fecha)}</TableCell><TableCell>{r.tipo}</TableCell><TableCell>{r.descripcion}</TableCell><TableCell><Estado valor={r.estado} label={r.estado} /></TableCell></TableRow>)}</TableBody>
        </Table></Tabla></TabsContent>
        <TabsContent value="hist"><Tabla><Table>
          <TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Acción</TableHead><TableHead>Campos modificados</TableHead></TableRow></TableHeader>
          <TableBody>{h.map((r) => {
            const ant = (r.anterior ?? {}) as Record<string, unknown>; const nue = (r.nuevo ?? {}) as Record<string, unknown>;
            const cambios = Object.keys(nue).filter((k) => k !== "updated_at" && JSON.stringify(ant[k]) !== JSON.stringify(nue[k]) && r.accion === "UPDATE");
            return <TableRow key={r.id}><TableCell>{fmtFechaHora(r.creado)}</TableCell><TableCell>{r.accion}</TableCell><TableCell className="text-xs">{cambios.map((k) => `${k}: ${String(ant[k] ?? "—")} → ${String(nue[k] ?? "—")}`).join(" · ") || "Creación"}</TableCell></TableRow>;
          })}</TableBody>
        </Table></Tabla></TabsContent>
      </Tabs>
    </div>
  );
}
