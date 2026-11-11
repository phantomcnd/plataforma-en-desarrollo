import { createFileRoute } from "@tanstack/react-router";
import { SolicitudesPage } from "@/components/sitap/Solicitudes";

export const Route = createFileRoute("/_authenticated/permisos-personales")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { title: "Permisos personales – SITAP" }, { name: "description", content: "Permisos por asuntos personales en horas o minutos." }, { property: "og:title", content: "Permisos personales – SITAP" }, { property: "og:description", content: "Permisos por asuntos personales en horas o minutos." }] }),
  component: () => <SolicitudesPage tipo="permiso_personal" titulo="Permisos personales" descripcion="Permisos por asuntos personales en horas o minutos." />,
});
