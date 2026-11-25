import { useState } from "react";
import { useConsulta } from "@/compartido/datos/consultas";
import { Formulario } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { textos } from "@/compartido/textos/textos";
import { flujo } from "@/compartido/textos/flujo";
import { errorAmigable } from "@/compartido/utilidades/errores";

type PersonaAprobadora = {
  id: string;
  codigo: string;
  nombres: string;
  cargo: string | null;
  departamento: string | null;
  rol: "jefe" | "funcionario" | "talento_humano" | "administrador" | null;
};
type Configuracion = {
  asignado: PersonaAprobadora | null;
  candidatos: PersonaAprobadora[];
};
const etiquetaRol = (rol: PersonaAprobadora["rol"]) =>
  rol === "funcionario" ? textos.roles.funcionario : rol ? flujo.roles[rol] : "";

/** Quién da la primera aprobación cuando pide una persona con rol Jefe (lo elige Talento Humano o el Administrador). */
export function AprobadorJefes() {
  const q = useConsulta<Configuracion>("configuracion_aprobador_jefes");
  const [editar, setEditar] = useState(false);
  const asignado = q.data?.asignado;
  return (
    <>
      <section
        aria-labelledby="titulo-aprobador-jefes"
        className="mb-8 rounded-lg border border-border bg-card p-4 shadow-panel"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <h2 id="titulo-aprobador-jefes" className="text-lg font-bold">
              {flujo.aprobadorJefesTitulo}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{flujo.aprobadorJefesAyuda}</p>
          </div>
          {asignado ? (
            <div className="min-w-56 rounded-md bg-muted px-3 py-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {flujo.aprobadorJefesActual}
              </p>
              <p className="font-semibold">
                {asignado.codigo} · {asignado.nombres}
              </p>
              <p className="text-sm text-muted-foreground">
                {[asignado.cargo, asignado.departamento, etiquetaRol(asignado.rol)]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          ) : q.isPending ? (
            <Skeleton className="h-16 w-56" />
          ) : q.error ? (
            <p role="alert" className="text-sm text-destructive">
              {errorAmigable(q.error)}
            </p>
          ) : (
            <p
              role="status"
              className="rounded-md bg-amber-50 px-3 py-2 text-sm font-medium text-amber-950"
            >
              {flujo.aprobadorJefesSinAsignar}
            </p>
          )}
          <Button
            variant={asignado ? "outline" : "default"}
            disabled={!q.data}
            onClick={() => setEditar(true)}
          >
            {asignado ? flujo.aprobadorJefesCambiar : flujo.aprobadorJefesElegir}
          </Button>
        </div>
        {q.data?.candidatos.length === 0 && (
          <p className="mt-3 text-sm text-muted-foreground">
            {flujo.aprobadorJefesNoHayCandidatos}
          </p>
        )}
      </section>
      {editar && q.data && (
        <Formulario
          titulo={flujo.aprobadorJefesTitulo}
          campos={[
            {
              clave: "empleado_id",
              titulo: flujo.aprobadorJefesCampo,
              ayuda: flujo.aprobadorJefesCampoAyuda,
              opcional: true,
              opciones: q.data.candidatos.map((p) => ({
                valor: p.id,
                titulo: [
                  p.codigo,
                  p.nombres,
                  p.cargo,
                  p.departamento || flujo.aprobadorJefesPersonaSinDepto,
                  etiquetaRol(p.rol),
                ]
                  .filter(Boolean)
                  .join(" · "),
              })),
            },
          ]}
          nombre="configurar_aprobador_jefes"
          inicial={{ empleado_id: asignado?.id ?? "" }}
          bloqueado={q.data.candidatos.length === 0}
          convertir={(v) => ({ p_empleado_id: v["empleado_id"] || null })}
          exito={flujo.aprobadorJefesHecho}
          resumen={
            q.data.candidatos.length === 0 ? (
              <p className="text-muted-foreground">{flujo.aprobadorJefesNoHayCandidatos}</p>
            ) : undefined
          }
          alCerrar={() => setEditar(false)}
        />
      )}
    </>
  );
}
