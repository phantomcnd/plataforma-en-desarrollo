import { createFileRoute } from "@tanstack/react-router";
import { Ajustes } from "@/modulos/ajustes/pantallas/Ajustes";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/ajustes")({
  head: () => cabecera(textos.titulos.ajustes, textos.subtitulos.ajustes),
  component: () => <Ajustes />,
});
