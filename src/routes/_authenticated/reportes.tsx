import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/reportes")({
  beforeLoad: () => {
    throw redirect({ to: "/indicadores-reportes", search: { pestana: "reportes" }, replace: true });
  },
});
