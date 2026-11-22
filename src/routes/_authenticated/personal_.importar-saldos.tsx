import { createFileRoute } from "@tanstack/react-router";
import { Importar } from "@/modulos/personal/pantallas/Importar";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/personal_/importar-saldos")({
  head: () => cabecera(textos.importacion.saldos, textos.importacion.nada),
  component: () => <Importar saldos />,
});
