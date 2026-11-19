import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { cabecera } from "@/compartido/datos/cabecera";
import { textos } from "@/compartido/textos/textos";
export const Route = createFileRoute("/$")({
  head: () => cabecera(textos.sistema.noEncontrada, textos.sistema.noEncontrada),
  beforeLoad: ({ params }) => {
    const partes = params._splat?.split("/") ?? [];
    const id = partes[1];
    if (partes[0] === "personal_" && id && partes.length === 2)
      throw redirect({ to: "/personal/$id", params: { id }, replace: true });
    throw notFound();
  },
});
