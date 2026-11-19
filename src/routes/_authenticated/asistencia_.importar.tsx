import { createFileRoute } from "@tanstack/react-router";
import { Importar } from "@/modulos/personal/pantallas/Importar";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/asistencia_/importar")({
  head: () => cabecera(textos.importacion.timbres, textos.importacion.nada),
  component: () => <Importar timbres />,
});
