import { createFileRoute } from "@tanstack/react-router";
import { Cuentas } from "@/modulos/cuentas/pantallas/Cuentas";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/cuentas")({
  head: () => cabecera(textos.titulos.cuentas, textos.subtitulos.cuentas),
  component: () => <Cuentas />,
});
