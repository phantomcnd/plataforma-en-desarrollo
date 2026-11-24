import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Check, Clock, X } from "lucide-react";
import { useConsulta } from "@/compartido/datos/consultas";
import { Formulario } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { textos } from "@/compartido/textos/textos";
import { interpolar } from "@/compartido/utilidades/plantilla";

/** Una marca de hoy. `estado` lo calcula el servidor con el horario de la persona (sin tolerancia). */
type Marca = {
  tipo: string;
  hora: string | null;
  programada: string | null;
  minutos: number | null;
  estado: "a_tiempo" | "tarde" | "temprano" | "registrada" | "sin_marca" | null;
};
type Hoy = {
  marcas: Marca[];
  siguiente: string | null;
  desde: string | null;
};

const t = textos.asistencia.marcar;
// Las cuatro marcas del día, como en el panel de Latacunga: mañana ingreso; tarde salida e ingreso; final salida.
const momentos: Record<string, { momento: string; que: string; entra: boolean }> = {
  entrada: { momento: t.manana, que: t.ingreso, entra: true },
  salida_almuerzo: { momento: t.tarde, que: t.salida, entra: false },
  regreso_almuerzo: { momento: t.tarde, que: t.ingreso, entra: true },
  salida: { momento: t.final, que: t.salida, entra: false },
};
const horaLocal = () =>
  new Date().toLocaleTimeString("es-EC", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "America/Guayaquil",
  });
/** Qué pasó con la marca, en palabras («Atraso de 12 min»); vacío si no hay nada que decir. */
function detalle(m: Marca): string {
  const n = String(m.minutos ?? 0);
  if (m.estado === "tarde")
    return interpolar(m.tipo === "regreso_almuerzo" ? t.almuerzoLargo : t.atrasoMin, { n });
  if (m.estado === "temprano") return interpolar(t.temprano, { n });
  if (m.estado === "a_tiempo") return t.aTiempo;
  return m.estado === "registrada" ? t.registrada : "";
}

/**
 * «Asistencia» del Inicio: la persona registra su propio ingreso y salida (la hora la pone el servidor, la
 * marca que toca también). Con horario, cada marca dice si fue a tiempo o con atraso, y la salida no se puede
 * marcar antes de su hora. Si todavía no se puede leer (por ejemplo, sin conexión), la tarjeta no se muestra.
 */
export function TarjetaAsistencia() {
  const hoy = useConsulta<Hoy>("marcaciones_hoy");
  const [reloj, setReloj] = useState(horaLocal);
  const [confirmando, setConfirmando] = useState(false);
  useEffect(() => {
    const cada = setInterval(() => setReloj(horaLocal()), 15000);
    return () => clearInterval(cada);
  }, []);
  const desde = hoy.data?.desde ?? null;
  const { refetch } = hoy;
  // Al llegar la hora, se vuelve a preguntar al servidor (él decide si ya se puede marcar).
  useEffect(() => {
    if (desde && reloj >= desde) void refetch();
  }, [desde, reloj, refetch]);
  if (!hoy.data) return null;
  const { marcas, siguiente } = hoy.data;
  const toca = siguiente ? momentos[siguiente] : undefined;
  return (
    <section
      aria-labelledby="titulo-asistencia"
      className="rounded-lg border border-t-4 border-border border-t-electric bg-card p-4 shadow-panel"
    >
      <div className="mb-3 flex items-center gap-2">
        <Clock aria-hidden="true" className="size-5 text-electric" />
        <h2 id="titulo-asistencia" className="text-base font-medium text-muted-foreground">
          {t.titulo}
        </h2>
      </div>
      <p className="font-display text-4xl font-extrabold">{reloj}</p>
      <p className="mb-3 text-muted-foreground">{t.hora}</p>
      <ol className="mb-4 space-y-3">
        {marcas.map((m) => {
          const info = momentos[m.tipo];
          if (!info) return null;
          const mal = m.estado === "tarde" || m.estado === "temprano";
          const sinMarca = m.estado === "sin_marca";
          return (
            <li key={m.tipo} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border ${
                  mal
                    ? "border-destructive bg-destructive/10 text-destructive"
                    : sinMarca
                      ? "border-destructive/50 text-destructive"
                      : m.estado === "a_tiempo"
                        ? "border-turquoise bg-turquoise/15 text-turquoise"
                        : m.hora
                          ? "border-muted-foreground text-muted-foreground"
                          : "border-border"
                }`}
              >
                {mal ? (
                  <AlertTriangle className="size-3.5" />
                ) : sinMarca ? (
                  <X className="size-3.5" />
                ) : m.estado === "a_tiempo" ? (
                  <Check className="size-4" />
                ) : m.hora ? (
                  <Clock className="size-3.5" />
                ) : null}
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-sm text-muted-foreground">
                  {info.momento}
                  {m.programada && ` · ${interpolar(t.programada, { hora: m.programada })}`}
                </span>
                {info.que}
                {m.hora && (
                  <span
                    className={`block text-sm ${mal ? "font-semibold text-destructive" : "text-muted-foreground"}`}
                  >
                    {detalle(m)}
                  </span>
                )}
              </span>
              <span
                className={
                  mal || sinMarca
                    ? "font-semibold text-destructive"
                    : m.tipo === siguiente
                      ? "font-semibold text-electric"
                      : ""
                }
              >
                {m.hora ?? (m.tipo === siguiente ? t.leToca : sinMarca ? t.sinMarca : t.sinHora)}
              </span>
            </li>
          );
        })}
      </ol>
      {toca ? (
        <Button className="w-full" disabled={Boolean(desde)} onClick={() => setConfirmando(true)}>
          {desde
            ? interpolar(t.desde, { hora: desde })
            : toca.entra
              ? t.registrarIngreso
              : t.registrarSalida}
        </Button>
      ) : (
        <Button className="w-full" variant="outline" disabled>
          {t.jornadaCompleta}
        </Button>
      )}
      {confirmando && toca && (
        <Formulario
          titulo={toca.entra ? t.registrarIngreso : t.registrarSalida}
          campos={[]}
          nombre="marcar_timbre"
          convertir={() => ({})}
          etiquetaEnviar={t.si}
          resumen={
            <div>
              <p className="font-semibold">
                {interpolar(toca.entra ? t.confirmarIngreso : t.confirmarSalida, { hora: reloj })}
              </p>
              <p className="text-muted-foreground">{t.confirmarAviso}</p>
            </div>
          }
          alGuardar={(r) => {
            const hecha = r as { tipo?: string; marcas?: Marca[] } | null;
            const marca = hecha?.marcas?.find((m) => m.tipo === hecha.tipo);
            const datos = {
              que: (toca.entra ? t.ingreso : t.salida).toLowerCase(),
              hora: marca?.hora ?? reloj,
            };
            if (marca && (marca.estado === "tarde" || marca.estado === "temprano"))
              toast.warning(
                interpolar(t.hechoTarde, { ...datos, detalle: detalle(marca).toLowerCase() }),
              );
            else toast.success(interpolar(t.hecho, datos));
            setConfirmando(false);
          }}
          alCerrar={() => setConfirmando(false)}
        />
      )}
    </section>
  );
}
