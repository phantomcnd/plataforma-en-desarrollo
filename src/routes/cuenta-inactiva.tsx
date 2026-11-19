import { createFileRoute } from "@tanstack/react-router";
import { AvisoCuenta } from "@/modulos/acceso/pantallas/AvisoCuenta";
import { cabecera } from "@/compartido/datos/cabecera";
import { textos } from "@/compartido/textos/textos";
export const Route = createFileRoute("/cuenta-inactiva")({
  head: () => cabecera(textos.tandaFinal.inactiva, textos.errores.CUENTA_INACTIVA),
  component: () => <AvisoCuenta inactiva />,
});
