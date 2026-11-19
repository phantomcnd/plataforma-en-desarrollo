import { createFileRoute } from "@tanstack/react-router";
import { Solicitudes } from "@/modulos/solicitudes/pantallas/Solicitudes";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/solicitudes")({
  head: () => cabecera(textos.titulos.solicitudes, textos.subtitulos.solicitudes),
  component: Solicitudes,
});
