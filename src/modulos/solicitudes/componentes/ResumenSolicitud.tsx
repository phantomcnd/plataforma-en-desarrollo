import { Link } from "@tanstack/react-router";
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
 * («faltan parámetros» no es lo mismo que «no tiene saldo inicial»).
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
  // El servidor da «disponible» vacío en dos casos; su estado dice cuál es.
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
      {pideDeMas(vista) && (
        <p role="status" className="font-medium">
          {p.avisoSaldoInsuficiente}
        </p>
      )}
      {sinSaldo(vista) && estado === "sin_parametros" && <AvisoParametros esTH={esTH} />}
      {sinSaldo(vista) && estado === "no_registrado" && (
        <p role="status" className="font-medium">
          {esTH ? p.avisoSaldoTH : p.avisoSaldoPropio}{" "}
          {esTH && (
            <Link to="/personal/importar-saldos" className="mr-3 text-primary underline">
              {p.cargarSaldos}
            </Link>
          )}
          {esTH && empleadoId && (
            <Link
              to="/personal/$id"
              params={{ id: empleadoId }}
              search={{ pestana: "vacaciones" }}
              className="text-primary underline"
            >
              {p.abrirFicha}
            </Link>
          )}
        </p>
      )}
      {vista["cruce"] && (
        <p role="alert">
          {errorAmigable(new ErrorServidor("CRUCE_FECHAS", JSON.stringify(vista["cruce"])))}
        </p>
      )}
    </>
  );
}
