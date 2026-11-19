import { createFileRoute } from "@tanstack/react-router";
import { Personal } from "@/modulos/personal/pantallas/Personal";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/mi-equipo")({
  head: () => cabecera(textos.titulos.equipo, textos.subtitulos.equipo),
  component: () => <Personal equipo />,
});
