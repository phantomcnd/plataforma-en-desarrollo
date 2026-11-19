import { createFileRoute } from "@tanstack/react-router";
import { Indicadores } from "@/modulos/indicadores-reportes/pantallas/Indicadores";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/indicadores-reportes")({
  validateSearch: (s: Record<string, unknown>): { pestana?: string } => ({
    pestana: s["pestana"] === "reportes" ? "reportes" : "indicadores",
  }),
  head: () => cabecera(textos.titulos.indicadores, textos.subtitulos.indicadores),
  component: Indicadores,
});
