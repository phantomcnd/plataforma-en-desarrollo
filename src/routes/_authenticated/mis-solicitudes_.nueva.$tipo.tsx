import { createFileRoute } from "@tanstack/react-router";
import { Nueva } from "@/modulos/solicitudes/pantallas/Nueva";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/mis-solicitudes_/nueva/$tipo")({
  head: () => cabecera(textos.comun.enviar, textos.subtitulos.propias),
  component: () => <Nueva tipo={Route.useParams().tipo} />,
});
