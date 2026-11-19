import { createFileRoute } from "@tanstack/react-router";
import { Planificacion } from "@/modulos/solicitudes/pantallas/Planificacion";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/mis-solicitudes_/planificacion")({
  head: () => cabecera(textos.titulos.planificacion, textos.subtitulos.planificacion),
  component: Planificacion,
});
