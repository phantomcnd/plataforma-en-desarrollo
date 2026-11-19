import { createFileRoute, redirect } from "@tanstack/react-router";
import { Solicitudes } from "@/modulos/solicitudes/pantallas/Solicitudes";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/aprobaciones")({
  head: () =>
    cabecera(
      textos.titulos.aprobaciones + " – " + textos.detalle.linea,
      textos.subtitulos.aprobaciones,
    ),
  beforeLoad: () => {
    throw redirect({ to: "/por-aprobar", replace: true });
  },
});
