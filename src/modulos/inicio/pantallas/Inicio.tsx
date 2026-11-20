import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useResumen, useConsulta } from "@/compartido/datos/consultas";
import { useAvisos, useGenerarAlertas } from "@/compartido/datos/avisos";
import type { Fila, Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { Estado } from "@/compartido/componentes/Estado";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { textos } from "@/compartido/textos/textos";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { valor } from "@/compartido/utilidades/valor";
import { Users, ClipboardCheck, Palmtree, Clock, Bell, CalendarDays } from "lucide-react";

type Ruta = "/por-aprobar" | "/personal" | "/asistencia" | "/mis-solicitudes" | "/agenda";
type Icono = typeof Users;

// Una tarjeta es un enlace completo a donde se trabaja, o solo un dato (sin flechas ni gráficos).
function Tarjeta({
  titulo,
  icono: Icon,
  a,
  children,
}: {
  titulo: string;
  icono: Icono;
  a?: Ruta;
  children: ReactNode;
}) {
  const contenido = (
    <>
      <span className="mb-3 flex size-10 items-center justify-center rounded-lg bg-electric/10 text-electric">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <h2 className="text-base font-medium text-muted-foreground">{titulo}</h2>
      <div className="mt-1 break-words font-display text-3xl font-extrabold text-foreground">
        {children}
      </div>
    </>
  );
  const clase = "block min-w-0 rounded-lg border border-border bg-card p-4 shadow-panel";
  return a ? (
    <Link to={a} className={`${clase} hover:bg-muted/50`}>
      {contenido}
    </Link>
  ) : (
    <div className={clase}>{contenido}</div>
  );
}

const cargando = <Skeleton className="h-9 w-16" />;
const lista = "mt-1 space-y-1 text-base font-normal";

export function Inicio() {
  const q = useResumen();
  useGenerarAlertas(q.data?.estado_cuenta === "ok");
  const rol = q.data?.rol;
  const esTH = rol === "administrador" || rol === "talento_humano";
  const esJefe = rol === "jefe";
  const tieneFicha = Boolean(q.data?.funcionario_id);
  const hoy = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Guayaquil" }).format(
    new Date(),
  );
  const avisos = useAvisos();
  const saldo = useConsulta<{ disponible: number | null }>(
    "saldo_vacaciones",
    {},
    tieneFicha && !esTH,
  );
  const indicadores = useConsulta<Fila>("indicadores", { p_desde: hoy, p_hasta: hoy }, esTH);
  const agenda = useConsulta<Lista>("agenda_mes", { p_desde: hoy, p_hasta: hoy }, esJefe);
  const propias = useConsulta<Lista>(
    "listar_solicitudes",
    { p_propias: true, p_limite: 25 },
    tieneFicha && rol === "funcionario",
  );
  const ausentes = (agenda.data?.filas ?? []).filter((f) => f["estado"] === "aprobada");
  const enTramite = (propias.data?.filas ?? [])
    .filter((f) => f["estado"] === "pendiente" || f["estado"] === "aprobada_jefe")
    .slice(0, 3);
  const dias = saldo.data
    ? valor(saldo.data["disponible"] ?? null)
    : saldo.error
      ? textos.comun.noRegistrado
      : cargando;
  const porAprobar = avisos.data ? avisos.data.por_aprobar : avisos.error ? "–" : cargando;
  const tarjetasTH = (
    <>
      <Tarjeta titulo={textos.panel.porAprobarFinal} icono={ClipboardCheck} a="/por-aprobar">
        {porAprobar}
      </Tarjeta>
      <Tarjeta titulo={textos.panel.personalActivo} icono={Users} a="/personal">
        {q.data?.personal_activo ?? cargando}
      </Tarjeta>
      <Tarjeta titulo={textos.panel.hoy} icono={Clock} a="/asistencia">
        {indicadores.data ? (
          <span className="text-xl">
            {interpolar(textos.panel.atrasosFaltas, {
              a: valor(indicadores.data["atrasos"] ?? 0),
              f: valor(indicadores.data["faltas"] ?? 0),
            })}
          </span>
        ) : indicadores.error ? (
          textos.comun.noRegistrado
        ) : (
          cargando
        )}
      </Tarjeta>
      <Tarjeta titulo={textos.panel.alertas} icono={Bell}>
        {avisos.data ? avisos.data.no_leidos : avisos.error ? "–" : cargando}
      </Tarjeta>
    </>
  );
  const tarjetasJefe = (
    <>
      <Tarjeta titulo={textos.panel.porAprobar} icono={ClipboardCheck} a="/por-aprobar">
        {porAprobar}
      </Tarjeta>
      <Tarjeta titulo={textos.panel.ausentesHoy} icono={CalendarDays} a="/agenda">
        {agenda.data ? (
          ausentes.length ? (
            <ul className={lista}>
              {ausentes.slice(0, 4).map((f, i) => (
                <li key={i}>
                  {valor(f["nombres"])} · {valor(f["tipo"])}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-base font-normal">{textos.panel.nadieAusente}</span>
          )
        ) : agenda.error ? (
          textos.comun.noRegistrado
        ) : (
          cargando
        )}
      </Tarjeta>
      {tieneFicha && (
        <Tarjeta titulo={textos.panel.misDias} icono={Palmtree}>
          {dias}
        </Tarjeta>
      )}
    </>
  );
  const tarjetasFuncionario = (
    <>
      <Tarjeta titulo={textos.panel.misDias} icono={Palmtree}>
        {dias}
      </Tarjeta>
      <Tarjeta titulo={textos.panel.enTramite} icono={ClipboardCheck} a="/mis-solicitudes">
        {propias.data ? (
          enTramite.length ? (
            <ul className={lista}>
              {enTramite.map((f, i) => (
                <li key={i} className="flex flex-wrap items-center gap-2">
                  {valor(f["tipo"])}{" "}
                  <Estado valor={String(f["estado"])} label={valor(f["estado"])} />
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-base font-normal">{textos.panel.sinTramite}</span>
          )
        ) : propias.error ? (
          textos.comun.noRegistrado
        ) : (
          cargando
        )}
      </Tarjeta>
    </>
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
          <div
            className={`grid gap-5 md:grid-cols-2 ${esTH ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}
          >
            {esTH ? tarjetasTH : esJefe ? tarjetasJefe : rol ? tarjetasFuncionario : null}
          </div>
          {!tieneFicha && rol && (
            <p className="my-6">
              {rol === "administrador"
                ? textos.sistema.noFichaAdmin
                : textos.sistema.cuentaSinFicha}
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            {(esTH || esJefe) && (
              <Button asChild>
                <Link to="/por-aprobar">{textos.panel.revisar}</Link>
              </Button>
            )}
            {tieneFicha && (
              <>
                <Button asChild variant={esTH || esJefe ? "outline" : "default"}>
                  <Link to="/mis-solicitudes/nueva/$tipo" params={{ tipo: "vacaciones" }}>
                    {textos.inicio.vacaciones}
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/mis-solicitudes/nueva/$tipo" params={{ tipo: "permiso_personal" }}>
                    {textos.inicio.permiso}
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link
                    to="/mis-solicitudes/nueva/$tipo"
                    params={{ tipo: "permiso_institucional" }}
                  >
                    {textos.tandaFinal.permisoInstitucional}
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/mi-asistencia">{textos.inicio.justificar}</Link>
                </Button>
              </>
            )}
          </div>
        </>
      )}
    </Pagina>
  );
}
