import { createFileRoute } from "@tanstack/react-router";
import { Solicitudes } from "@/modulos/solicitudes/pantallas/Solicitudes";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/permisos-institucionales")({
  head: () => cabecera(textos.tipos.permiso_institucional, textos.subtitulos.propias),
  component: () => <Solicitudes propias />,
});
