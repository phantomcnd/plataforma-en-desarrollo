import { createFileRoute } from "@tanstack/react-router";
import { Novedades } from "@/modulos/novedades/pantallas/Novedades";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/novedades")({
  head: () => cabecera(textos.titulos.novedades, textos.subtitulos.novedades),
  component: () => <Novedades />,
});
