import { createFileRoute } from "@tanstack/react-router";
import { Catalogos } from "@/modulos/catalogos/pantallas/Catalogos";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/catalogos")({
  head: () => cabecera(textos.titulos.catalogos, textos.subtitulos.catalogos),
  component: () => <Catalogos />,
});
