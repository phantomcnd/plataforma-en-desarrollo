import { createFileRoute } from "@tanstack/react-router";
import { Detalle } from "@/modulos/solicitudes/pantallas/Detalle";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/solicitud/$id")({
  head: () => cabecera(textos.titulos.detalle, textos.subtitulos.detalle),
  component: () => <Detalle id={Route.useParams().id} />,
});
