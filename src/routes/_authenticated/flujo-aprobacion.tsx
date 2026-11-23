import { createFileRoute } from "@tanstack/react-router";
import { FlujoAprobacion } from "@/modulos/flujo/pantallas/FlujoAprobacion";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/flujo-aprobacion")({
  head: () => cabecera(textos.titulos.flujo, textos.subtitulos.flujo),
  component: () => <FlujoAprobacion />,
});
