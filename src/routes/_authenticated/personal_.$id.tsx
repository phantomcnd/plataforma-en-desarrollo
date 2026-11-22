import { createFileRoute } from "@tanstack/react-router";
import { Ficha } from "@/modulos/personal/pantallas/Ficha";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
function Pantalla() {
  return <Ficha id={Route.useParams().id} pestana={Route.useSearch().pestana} />;
}
export const Route = createFileRoute("/_authenticated/personal_/$id")({
  // Permite abrir la ficha directo en «Vacaciones» (por ejemplo, desde el aviso de saldo sin registrar).
  validateSearch: (s: Record<string, unknown>): { pestana?: "vacaciones" } =>
    s["pestana"] === "vacaciones" ? { pestana: "vacaciones" } : {},
  head: () => cabecera(textos.titulos.ficha, textos.subtitulos.ficha),
  component: Pantalla,
});
