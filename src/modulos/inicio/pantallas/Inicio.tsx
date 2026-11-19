import { useResumen, useConsulta } from "@/compartido/datos/consultas";
import { Pagina } from "@/compartido/componentes/Pagina";
import { Button } from "@/components/ui/button";
import { textos } from "@/compartido/textos/textos";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { Users, ClipboardCheck, Palmtree } from "lucide-react";
import { useGenerarAlertas } from "@/compartido/datos/avisos";
export function Inicio() {
  const q = useResumen();
  useGenerarAlertas(q.data?.estado_cuenta === "ok");
  const saldo = useConsulta<{ disponible: number | null }>(
    "saldo_vacaciones",
    {},
    Boolean(q.data?.["funcionario_id"]),
  );
  return (
    <Pagina titulo={textos.titulos.inicio} subtitulo={textos.subtitulos.inicio}>
      {q.error ? (
        <div role="alert">
          <p>{errorAmigable(q.error)}</p>
          <Button onClick={() => q.refetch()}>{textos.comun.reintentar}</Button>
        </div>
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-3">
            {[
              [textos.inicio.activos, q.data?.["personal_activo"]],
              [textos.inicio.pendientes, q.data?.["pendientes"]],
              [textos.inicio.disponibles, saldo.data?.["disponible"] ?? textos.comun.noRegistrado],
            ].map(([t, v], i) => (
              <div
                key={String(t)}
                className="min-w-0 rounded-lg border border-border bg-card p-4 shadow-panel"
              >
                <span
                  className={`mb-3 flex size-10 items-center justify-center rounded-lg ${i === 0 ? "bg-electric/10 text-electric" : i === 1 ? "bg-orange/10 text-foreground" : "bg-turquoise/10 text-foreground"}`}
                >
                  {i === 0 ? (
                    <Users className="size-5" aria-hidden="true" />
                  ) : i === 1 ? (
                    <ClipboardCheck className="size-5" aria-hidden="true" />
                  ) : (
                    <Palmtree className="size-5" aria-hidden="true" />
                  )}
                </span>
                <h2 className="text-base font-medium text-muted-foreground">{t}</h2>
                <p className="mt-1 break-words font-display text-3xl font-extrabold text-foreground">
                  {v}
                </p>
              </div>
            ))}
          </div>
          {!q.data?.["funcionario_id"] && (
            <p className="my-6">
              {q.data?.["rol"] === "administrador"
                ? textos.sistema.noFichaAdmin
                : textos.sistema.cuentaSinFicha}
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild>
              <a href="/mis-solicitudes/nueva/vacaciones">{textos.inicio.vacaciones}</a>
            </Button>
            <Button asChild variant="outline">
              <a href="/mis-solicitudes/nueva/permiso_personal">{textos.inicio.permiso}</a>
            </Button>
            <Button asChild variant="outline">
              <a href="/mi-asistencia">{textos.inicio.justificar}</a>
            </Button>
          </div>
        </>
      )}
    </Pagina>
  );
}
