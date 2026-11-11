import { createFileRoute } from "@tanstack/react-router";
import { SolicitudesPage } from "@/components/sitap/Solicitudes";

export const Route = createFileRoute("/_authenticated/permisos-institucionales")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { title: "Permisos institucionales – SITAP" }, { name: "description", content: "Comisiones, capacitaciones y diligencias oficiales." }, { property: "og:title", content: "Permisos institucionales – SITAP" }, { property: "og:description", content: "Comisiones, capacitaciones y diligencias oficiales." }] }),
  component: () => <SolicitudesPage tipo="permiso_institucional" titulo="Permisos institucionales" descripcion="Comisiones, capacitaciones y diligencias oficiales." />,
});
