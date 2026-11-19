import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "SITAP – Cuerpo de Bomberos de Latacunga" },
      {
        name: "description",
        content: "Plataforma de asistencia, vacaciones, permisos y novedades del personal.",
      },
      { property: "og:title", content: "SITAP – Cuerpo de Bomberos de Latacunga" },
      {
        property: "og:description",
        content: "Plataforma de asistencia, vacaciones, permisos y novedades del personal.",
      },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/panel" });
  },
});
