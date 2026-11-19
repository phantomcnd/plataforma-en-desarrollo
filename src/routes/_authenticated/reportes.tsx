import { createFileRoute } from "@tanstack/react-router";
import { Indicadores } from "@/modulos/indicadores-reportes/pantallas/Indicadores";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/reportes")({
  head: () =>
    cabecera(textos.comun.excel + " – " + textos.comun.pdf, textos.subtitulos.indicadores),
  component: () => <Indicadores />,
});
