import { createFileRoute } from "@tanstack/react-router";
import { Encabezado } from "@/components/sitap/ui";
import { Tablero } from "@/components/sitap/Tablero";

export const Route = createFileRoute("/_authenticated/indicadores")({
  head: () => ({ meta: [{ title: "Indicadores de Talento Humano – SITAP" }, { name: "description", content: "Ausentismo, puntualidad y cumplimiento de jornada." }] }),
  component: () => (
    <div>
      <Encabezado titulo="Indicadores de Talento Humano" descripcion="Tasa de ausentismo = horas no trabajadas ÷ horas programadas × 100. El tiempo cubierto por permisos aprobados no cuenta como atraso." />
      <Tablero completo />
    </div>
  ),
});
