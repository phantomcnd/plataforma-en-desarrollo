import { createFileRoute } from "@tanstack/react-router";
import { AvisoCuenta } from "@/modulos/acceso/pantallas/AvisoCuenta";
import { cabecera } from "@/compartido/datos/cabecera";
import { textos } from "@/compartido/textos/textos";
export const Route = createFileRoute("/sin-ficha")({
  head: () => cabecera(textos.comun.sinFicha, textos.errores.SIN_FICHA),
  component: AvisoCuenta,
});
