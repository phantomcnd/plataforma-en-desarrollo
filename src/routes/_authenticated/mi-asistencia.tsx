import { createFileRoute } from "@tanstack/react-router";
import { Asistencia } from "@/modulos/asistencia/pantallas/Asistencia";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/mi-asistencia")({
  head: () => cabecera(textos.titulos.miAsistencia, textos.subtitulos.miAsistencia),
  component: () => <Asistencia propia />,
});
