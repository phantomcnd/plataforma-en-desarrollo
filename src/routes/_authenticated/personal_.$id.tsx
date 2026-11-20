import { createFileRoute } from "@tanstack/react-router";
import { Ficha } from "@/modulos/personal/pantallas/Ficha";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
function Pantalla() {
  return <Ficha id={Route.useParams().id} />;
}
export const Route = createFileRoute("/_authenticated/personal_/$id")({
  head: () => cabecera(textos.titulos.ficha, textos.subtitulos.ficha),
  component: Pantalla,
});
