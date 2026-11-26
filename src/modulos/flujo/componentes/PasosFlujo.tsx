import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowRight, CheckCheck, UserCheck, UserRound } from "lucide-react";
import { useResumen } from "@/compartido/datos/consultas";
import { flujo } from "@/compartido/textos/flujo";
import { textos } from "@/compartido/textos/textos";

type Aprobador = { id: string; nombres: string; rol: string; departamento?: string | null };

/** Los tres pasos de una solicitud, dibujados de izquierda a derecha (de arriba abajo en el teléfono). */
export function PasosFlujo({ aprobadores }: { aprobadores: Aprobador[] }) {
  const p = flujo.pasos;
  const esAdministrador = useResumen().data?.rol === "administrador";
  const pasos = [
    { n: 1, titulo: p.uno, ayuda: p.unoAyuda, Icono: UserRound },
    { n: 2, titulo: p.dos, ayuda: p.dosAyuda, Icono: UserCheck },
    { n: 3, titulo: p.tres, ayuda: p.tresAyuda, Icono: CheckCheck },
  ];
  return (
    <section aria-labelledby="titulo-pasos" className="mb-8">
      <h2 id="titulo-pasos" className="mb-3 text-lg font-bold">
        {p.titulo}
      </h2>
      <ol className="flex flex-col items-stretch gap-2 lg:flex-row">
        {pasos.map(({ n, titulo, ayuda, Icono }) => (
          <li key={n} className="contents">
            {n > 1 && (
              <span aria-hidden="true" className="flex items-center justify-center text-primary">
                <ArrowRight className="hidden size-6 lg:block" />
                <ArrowDown className="size-6 lg:hidden" />
              </span>
            )}
            <div className="flex flex-1 gap-3 rounded-lg border border-border bg-card p-4 shadow-panel">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Icono aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="font-bold">
                  {n}. {titulo}
                </p>
                <p className="text-muted-foreground">{ayuda}</p>
                {n === 3 && (
                  <>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {aprobadores.length === 0 && (
                        <li className="text-muted-foreground">{p.nadie}</li>
                      )}
                      {aprobadores.map((a) => (
                        <li key={a.id} className="rounded bg-muted px-2 py-1 text-sm font-medium">
                          {a.nombres}
                          <span className="text-muted-foreground">
                            {" · "}
                            {textos.roles[a.rol as keyof typeof textos.roles] ?? a.rol}
                            {a.departamento ? ` · Jefe de ${a.departamento}` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-sm text-muted-foreground">
                      {esAdministrador ? p.comoCambiar : p.soloAdmin}
                    </p>
                    {esAdministrador && (
                      <Link
                        to="/cuentas"
                        className="mt-1 inline-block text-sm font-medium text-primary underline"
                      >
                        {p.irCuentas}
                      </Link>
                    )}
                  </>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
