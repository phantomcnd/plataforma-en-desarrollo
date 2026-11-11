import { createFileRoute } from "@tanstack/react-router";
import { SolicitudesPage } from "@/components/sitap/Solicitudes";

export const Route = createFileRoute("/_authenticated/vacaciones")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { title: "Vacaciones – SITAP" }, { name: "description", content: "Solicitudes, saldos y calendario de vacaciones del personal." }, { property: "og:title", content: "Vacaciones – SITAP" }, { property: "og:description", content: "Solicitudes, saldos y calendario de vacaciones del personal." }] }),
  component: () => <SolicitudesPage tipo="vacaciones" titulo="Vacaciones" descripcion="Solicitudes, saldos y calendario de vacaciones del personal." />,
});
