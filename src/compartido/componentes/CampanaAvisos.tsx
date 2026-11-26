import { useState } from "react";
import { Bell } from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useAvisos } from "../datos/avisos";
import { useAccion } from "../datos/consultas";
import { textos, etiqueta } from "../textos/textos";
import { interpolar } from "../utilidades/plantilla";
import { errorAmigable } from "../utilidades/errores";
export function CampanaAvisos() {
  const q = useAvisos();
  const navegar = useNavigate();
  const leer = useAccion("marcar_aviso_leido");
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState("");
  const total = (q.data?.no_leidos ?? 0) + (q.data?.por_aprobar ?? 0);
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="relative min-h-11 min-w-11"
        aria-label={
          total > 0 ? interpolar(textos.panel.avisosSinLeer, { n: total }) : textos.inicio.avisos
        }
        onClick={() => setAbierto(true)}
      >
        <Bell aria-hidden="true" />
        {total > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 rounded-full bg-warning px-1 text-base font-bold text-foreground"
          >
            {total}
          </span>
        )}
      </Button>
      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent>
          <DialogTitle>{textos.inicio.avisos}</DialogTitle>
          {q.error && <p role="alert">{errorAmigable(q.error)}</p>}
          {q.error && (
            <Button variant="outline" onClick={() => q.refetch()}>
              {textos.comun.reintentar}
            </Button>
          )}
          {error && <p role="alert">{error}</p>}
          {(q.data?.por_aprobar ?? 0) > 0 && (
            <Button asChild variant="outline">
              <Link to="/por-aprobar" onClick={() => setAbierto(false)}>
                {textos.inicio.revisar} ({q.data?.por_aprobar})
              </Link>
            </Button>
          )}
          {q.data?.avisos.map((a) => {
            const tipo = String(a["tipo"]);
            const params = a["params"];
            const datos =
              params && typeof params === "object" && !Array.isArray(params) ? { ...params } : {};
            if (typeof datos["estado"] === "string") datos["estado"] = etiqueta(datos["estado"]);
            // Quien da el visto bueno final recibe el aviso de una solicitud ajena.
            const clave =
              tipo === "solicitud" && datos["siguiente"] === "aprobacion_final"
                ? "solicitudPorAprobar"
                : tipo;
            const plantilla = textos.tandaFinal[clave as keyof typeof textos.tandaFinal];
            return (
              <Button
                key={String(a["id"])}
                variant="outline"
                className="h-auto min-h-11 whitespace-normal text-left"
                onClick={async () => {
                  try {
                    await leer.mutateAsync({ p_aviso_id: a["id"] });
                    setAbierto(false);
                    if (a["solicitud_id"])
                      await navegar({
                        to: "/solicitud/$id",
                        params: { id: String(a["solicitud_id"]) },
                      });
                    else if (tipo === "planificacion_proxima")
                      await navegar({ to: "/mis-solicitudes/planificacion" });
                    else await navegar({ to: "/mi-ficha" });
                  } catch (e) {
                    setError(errorAmigable(e));
                  }
                }}
              >
                {typeof plantilla === "string"
                  ? interpolar(plantilla, datos)
                  : textos.inicio.avisos}
              </Button>
            );
          })}
          {total === 0 && <p>{textos.tandaFinal.sinAvisos}</p>}
        </DialogContent>
      </Dialog>
    </>
  );
}
