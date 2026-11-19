import { createFileRoute } from "@tanstack/react-router";
import { Inicio } from "@/modulos/inicio/pantallas/Inicio";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/panel")({
  head: () => cabecera(textos.titulos.inicio, textos.subtitulos.inicio),
  component: () => <Inicio />,
});
