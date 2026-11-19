import { createFileRoute } from "@tanstack/react-router";
import { Nueva } from "@/modulos/solicitudes/pantallas/Nueva";
import { textos } from "@/compartido/textos/textos";
import { cabecera } from "@/compartido/datos/cabecera";
export const Route = createFileRoute("/_authenticated/mis-solicitudes_/nueva/$tipo")({
  validateSearch: (
    input: Record<string, unknown>,
  ): { fecha?: string | undefined; evento?: string | undefined; hasta?: string | undefined } => ({
    fecha: typeof input["fecha"] === "string" ? input["fecha"] : undefined,
    evento: typeof input["evento"] === "string" ? input["evento"] : undefined,
    hasta: typeof input["hasta"] === "string" ? input["hasta"] : undefined,
  }),
  head: () => cabecera(textos.comun.enviar, textos.subtitulos.propias),
  component: () => {
    const s = Route.useSearch();
    return (
      <Nueva
        tipo={Route.useParams().tipo}
        inicial={{
          fecha_desde: s.fecha ?? "",
          fecha_hasta: s.hasta ?? s.fecha ?? "",
          justifica: s.evento ?? "",
        }}
      />
    );
  },
});
