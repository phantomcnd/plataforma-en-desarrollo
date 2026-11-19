import { createFileRoute } from "@tanstack/react-router";
import { Indicadores } from "@/modulos/indicadores-reportes/pantallas/Indicadores";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/indicadores")({
  head: () =>
    cabecera(
      textos.titulos.indicadores + " – " + textos.inicio.activos,
      textos.subtitulos.indicadores,
    ),
  component: () => <Indicadores />,
});
