import { createFileRoute } from "@tanstack/react-router";
import { Agenda } from "@/modulos/solicitudes/pantallas/Agenda";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/agenda")({
  head: () => cabecera(textos.titulos.agenda, textos.subtitulos.agenda),
  component: Agenda,
});
