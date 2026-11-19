import { createFileRoute } from "@tanstack/react-router";
import { Personal } from "@/modulos/personal/pantallas/Personal";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/personal")({
  head: () => cabecera(textos.titulos.personal, textos.subtitulos.personal),
  component: () => <Personal />,
});
