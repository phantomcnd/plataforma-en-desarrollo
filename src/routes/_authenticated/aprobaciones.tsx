import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/aprobaciones")({
  beforeLoad: () => {
    throw redirect({ to: "/por-aprobar", replace: true });
  },
});
