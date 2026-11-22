import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, Clock } from "lucide-react";
import { useConsulta } from "@/compartido/datos/consultas";
import { Formulario } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { textos } from "@/compartido/textos/textos";
import { interpolar } from "@/compartido/utilidades/plantilla";

type Marca = { tipo: string; hora: string | null };
type Hoy = { marcas: Marca[]; siguiente: string | null };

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
    timeZone: "America/Guayaquil",
  });

/**
 * «Asistencia» del Inicio: la persona registra su propio ingreso y salida (la hora la pone el servidor, la
 * marca que toca también). Si todavía no se puede leer (por ejemplo, sin conexión), la tarjeta no se muestra.
 */
export function TarjetaAsistencia() {
  const hoy = useConsulta<Hoy>("marcaciones_hoy");
  const [reloj, setReloj] = useState(horaLocal);
  const [confirmando, setConfirmando] = useState(false);
  useEffect(() => {
    const cada = setInterval(() => setReloj(horaLocal()), 15000);
    return () => clearInterval(cada);
  }, []);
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
      <ol className="mb-4 space-y-2">
        {marcas.map((m) => {
          const info = momentos[m.tipo];
          if (!info) return null;
          return (
            <li key={m.tipo} className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className={`flex size-6 shrink-0 items-center justify-center rounded-full border ${m.hora ? "border-turquoise bg-turquoise/15 text-turquoise" : "border-border"}`}
              >
                {m.hora && <Check className="size-4" />}
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-sm text-muted-foreground">{info.momento}</span>
                {info.que}
              </span>
              <span className={m.tipo === siguiente ? "font-semibold text-electric" : ""}>
                {m.hora ?? (m.tipo === siguiente ? t.leToca : t.sinHora)}
              </span>
            </li>
          );
        })}
      </ol>
      {toca ? (
        <Button className="w-full" onClick={() => setConfirmando(true)}>
          {toca.entra ? t.registrarIngreso : t.registrarSalida}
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
            toast.success(
              interpolar(t.hecho, {
                que: (toca.entra ? t.ingreso : t.salida).toLowerCase(),
                hora: marca?.hora ?? reloj,
              }),
            );
            setConfirmando(false);
          }}
          alCerrar={() => setConfirmando(false)}
        />
      )}
    </section>
  );
}
