import { createFileRoute } from "@tanstack/react-router";
import { SolicitudesPage } from "@/components/sitap/Solicitudes";

export const Route = createFileRoute("/_authenticated/permisos-personales")({
  head: () => ({ meta: [{ title: "Permisos personales – SITAP" }, { name: "description", content: "Permisos por asuntos personales en horas o minutos." }] }),
  component: () => <SolicitudesPage tipo="permiso_personal" titulo="Permisos personales" descripcion="Permisos por asuntos personales en horas o minutos." />,
});
