import type { Fila } from "@/compartido/datos/rpc";
import { ErrorServidor } from "@/compartido/datos/rpc";
import { useConsulta } from "@/compartido/datos/consultas";
import { AvisoParametros } from "@/compartido/componentes/AvisoParametros";
import { textos } from "@/compartido/textos/textos";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { cifraCorta, duracion, pideDeMas, sinSaldo } from "@/compartido/utilidades/solicitud";

/**
 * Lo que ve la persona antes de enviar: duración y días que se descuentan; el saldo solo si se
 * conoce y la solicitud descuenta. Si algo impide enviar, se dice UNA vez, con su motivo real
 * (el saldo se calcula solo; si no se conoce es porque faltan datos de «Vacaciones y asistencia»).
 */
export function ResumenSolicitud({
  vista,
  empleadoId,
  esTH,
}: {
  vista: Fila;
  empleadoId: string | undefined;
  esTH: boolean;
}) {
  const p = textos.panel;
  // El servidor da «disponible» vacío solo cuando faltan parámetros; su estado lo confirma.
  const estado = useConsulta<Fila>(
    "saldo_vacaciones",
    { p_funcionario_id: empleadoId },
    Boolean(empleadoId) && sinSaldo(vista),
  ).data?.["estado"];
  // En la vista previa este código solo sale cuando falta «Horas que equivalen a un día».
  if (vista["error"] === "SALDO_NO_CONFIGURADO") return <AvisoParametros esTH={esTH} />;
  if (vista["error"])
    return (
      <p role="alert">
        {errorAmigable(new ErrorServidor(String(vista["error"]), String(vista["detalle"] ?? "")))}
      </p>
    );
  const conSaldo = vista["disponible"] != null && Number(vista["dias_descuento"]) > 0;
  const datos: [string, string][] = [
    [textos.campos.duracion, duracion(vista["cantidad"], vista["unidad"])],
    [textos.campos.dias_descuento, cifraCorta(vista["dias_descuento"])],
    ...(conSaldo
      ? ([
          [textos.campos.disponible, cifraCorta(vista["disponible"])],
          [textos.campos.saldo_posterior, cifraCorta(vista["saldo_posterior"])],
        ] as [string, string][])
      : []),
  ];
  return (
    <>
      <dl
        className={`grid grid-cols-2 gap-3 rounded-md border border-border bg-muted/40 p-3 ${conSaldo ? "sm:grid-cols-4" : ""}`}
      >
        {datos.map(([titulo, dato]) => (
          <div key={titulo}>
            <dt className="text-sm text-muted-foreground">{titulo}</dt>
            <dd className="font-semibold">{dato}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted-foreground">{p.diasLaborablesAyuda}</p>
      {pideDeMas(vista) && (
        <p role="status" className="font-medium">
          {p.avisoSaldoInsuficiente}
        </p>
      )}
      {sinSaldo(vista) && estado === "sin_parametros" && <AvisoParametros esTH={esTH} />}
      {vista["cruce"] && (
        <p role="alert">
          {errorAmigable(new ErrorServidor("CRUCE_FECHAS", JSON.stringify(vista["cruce"])))}
        </p>
      )}
    </>
  );
}
