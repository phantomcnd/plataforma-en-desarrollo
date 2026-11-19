import { createFileRoute } from "@tanstack/react-router";
import { Ingreso } from "@/modulos/acceso/pantallas/Ingreso";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/recuperar")({
  head: () => cabecera(textos.acceso.recuperacion, textos.acceso.recuperada),
  component: () => <Ingreso modo="recuperar" />,
});
