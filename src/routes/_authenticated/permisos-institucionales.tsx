import { createFileRoute } from "@tanstack/react-router";
import { SolicitudesPage } from "@/components/sitap/Solicitudes";

export const Route = createFileRoute("/_authenticated/permisos-institucionales")({
  head: () => ({ meta: [{ title: "Permisos institucionales – SITAP" }, { name: "description", content: "Comisiones, capacitaciones y diligencias oficiales." }] }),
  component: () => <SolicitudesPage tipo="permiso_institucional" titulo="Permisos institucionales" descripcion="Comisiones, capacitaciones y diligencias oficiales." />,
});
