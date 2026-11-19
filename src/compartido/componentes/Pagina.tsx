import type { ReactNode } from "react";
import { textos } from "../textos/textos";
import { useResumen } from "../datos/consultas";
export function Pagina({
  titulo,
  subtitulo,
  children,
  accion,
  roles,
}: {
  titulo: string;
  subtitulo: string;
  children: ReactNode;
  accion?: ReactNode;
  roles?: string[] | undefined;
}) {
  const q = useResumen();
  if (roles && q.data && !roles.includes(q.data.rol))
    return (
      <div role="alert">
        <h1 className="text-2xl font-bold">{titulo}</h1>
        <p>{textos.sistema.sinPermiso}</p>
        <a href="/panel">{textos.comun.inicio}</a>
      </div>
    );
  return (
    <section>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{titulo}</h1>
          <p className="mt-2 text-muted-foreground">{subtitulo}</p>
        </div>
        {accion}
      </div>
      {children}
    </section>
  );
}
