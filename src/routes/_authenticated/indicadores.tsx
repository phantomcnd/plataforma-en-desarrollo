import { createFileRoute } from "@tanstack/react-router";
import { Encabezado } from "@/components/sitap/ui";
import { Tablero } from "@/components/sitap/Tablero";

export const Route = createFileRoute("/_authenticated/indicadores")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { title: "Indicadores de Talento Humano – SITAP" }, { name: "description", content: "Ausentismo, puntualidad y cumplimiento de jornada." }, { property: "og:title", content: "Indicadores de Talento Humano – SITAP" }, { property: "og:description", content: "Ausentismo, puntualidad y cumplimiento de jornada." }] }),
  component: () => (
    <div>
      <Encabezado titulo="Indicadores de Talento Humano" descripcion="Tasa de ausentismo = horas no trabajadas ÷ horas programadas × 100. El tiempo cubierto por permisos aprobados no cuenta como atraso." />
      <Tablero completo />
    </div>
  ),
});
