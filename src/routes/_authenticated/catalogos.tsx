import { createFileRoute, redirect } from "@tanstack/react-router";

// «Catálogos» ahora se llama «Ajustes del sistema» (decisión del dueño, 23/11/2026): la dirección vieja lleva a la nueva.
export const Route = createFileRoute("/_authenticated/catalogos")({
  beforeLoad: () => {
    throw redirect({ to: "/ajustes", replace: true });
  },
});
