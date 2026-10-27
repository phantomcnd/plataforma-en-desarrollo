import { createFileRoute } from "@tanstack/react-router";
import { Encabezado } from "@/components/sitap/ui";
import { Tablero } from "@/components/sitap/Tablero";

export const Route = createFileRoute("/_authenticated/panel")({
  head: () => ({ meta: [{ title: "Panel principal – SITAP" }, { name: "description", content: "Resumen de asistencia y novedades del personal." }] }),
  component: () => (
    <div>
      <Encabezado titulo="Panel principal" descripcion="Resumen de asistencia, solicitudes y novedades." />
      <Tablero />
    </div>
  ),
});
