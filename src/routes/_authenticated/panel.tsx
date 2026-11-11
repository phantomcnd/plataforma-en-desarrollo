import { createFileRoute } from "@tanstack/react-router";
import { Encabezado } from "@/components/sitap/ui";
import { Tablero } from "@/components/sitap/Tablero";

export const Route = createFileRoute("/_authenticated/panel")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { title: "Panel principal – SITAP" }, { name: "description", content: "Resumen de asistencia y novedades del personal." }, { property: "og:title", content: "Panel principal – SITAP" }, { property: "og:description", content: "Resumen de asistencia y novedades del personal." }] }),
  component: () => (
    <div>
      <Encabezado titulo="Panel principal" descripcion="Tu equipo, su tiempo y todo lo que importa. Visión general de Talento Humano." />
      <Tablero />
    </div>
  ),
});
