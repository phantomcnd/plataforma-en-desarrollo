import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { textos } from "../textos/textos";
import { useResumen } from "../datos/consultas";
import type { Lista } from "../utilidades/permisos";

export function Pagina({
  titulo,
  subtitulo,
  children,
  accion,
  roles,
  aprobadorJefes = false,
  volver,
}: {
  titulo: string;
  subtitulo: string;
  children: ReactNode;
  accion?: ReactNode;
  roles?: string[] | undefined;
  /** Permite a la persona designada abrir «Por aprobar» aunque conserve el rol Funcionario. */
  aprobadorJefes?: boolean;
  /** Solo en pantallas internas: la lista de la que dependen. Como en Latacunga, es un enlace fijo, no «atrás». */
  volver?: Lista | undefined;
}) {
  const q = useResumen();
  if (
    roles &&
    q.data &&
    !roles.includes(q.data.rol) &&
    !(aprobadorJefes && q.data.puede_aprobar_jefes)
  )
    return (
      <div
        role="alert"
        className="space-y-4 rounded-md border border-border bg-card p-5 shadow-panel"
      >
        <h1 className="text-2xl font-bold">{titulo}</h1>
        <p>{textos.sistema.sinPermiso}</p>
        <Link to="/panel">{textos.comun.inicio}</Link>
      </div>
    );
  return (
    <section className="min-w-0 [&_input[type=checkbox]]:size-4 [&_input[type=checkbox]]:min-h-0! [&_input[type=radio]]:size-4 [&_input[type=radio]]:min-h-0! [&_label:has(input[type=checkbox])]:flex [&_label:has(input[type=checkbox])]:min-h-11 [&_label:has(input[type=checkbox])]:items-center [&_label:has(input[type=checkbox])]:gap-2 [&_input]:max-w-full [&_select]:max-w-full [&_[role=alert]]:rounded-md [&_[role=alert]]:border [&_[role=alert]]:border-border [&_[role=alert]]:bg-card [&_[role=alert]]:p-4 [&_[role=alert]]:shadow-panel">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold text-foreground">{titulo}</h1>
          <p className="mt-1 text-base text-muted-foreground">{subtitulo}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {volver && (
            <Button asChild variant="outline">
              <Link to={volver}>
                <ArrowLeft aria-hidden="true" />
                {textos.comun.volver}
              </Link>
            </Button>
          )}
          {accion}
        </div>
      </div>
      {children}
    </section>
  );
}
