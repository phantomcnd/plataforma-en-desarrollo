import { createFileRoute } from "@tanstack/react-router";
import { Ingreso } from "@/modulos/acceso/pantallas/Ingreso";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/definir-contrasena")({
  head: () => cabecera(textos.acceso.definir, textos.acceso.aviso),
  component: () => <Ingreso modo="definir" />,
});
