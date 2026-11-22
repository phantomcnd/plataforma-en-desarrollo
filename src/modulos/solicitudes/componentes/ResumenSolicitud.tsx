import { Link } from "@tanstack/react-router";
import type { Fila } from "@/compartido/datos/rpc";
import { ErrorServidor } from "@/compartido/datos/rpc";
import { textos } from "@/compartido/textos/textos";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { cifraCorta, duracion, pideDeMas, sinSaldo } from "@/compartido/utilidades/solicitud";

/**
 * Lo que ve la persona antes de enviar: duración, días que se descuentan y saldo, en una sola fila
 * para que el formulario no crezca. Si falta el saldo inicial lo dice con palabras y dice dónde se registra.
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
  if (vista["error"])
    return (
      <p role="alert">
        {errorAmigable(new ErrorServidor(String(vista["error"]), String(vista["detalle"] ?? "")))}
      </p>
    );
  const saldo = (v: unknown) => (v == null ? p.saldoSinRegistrar : cifraCorta(v));
  const datos: [string, string][] = [
    [textos.campos.duracion, duracion(vista["cantidad"], vista["unidad"])],
    [textos.campos.dias_descuento, cifraCorta(vista["dias_descuento"])],
    [textos.campos.disponible, saldo(vista["disponible"])],
    [textos.campos.saldo_posterior, saldo(vista["saldo_posterior"])],
  ];
  return (
    <>
      <dl className="grid grid-cols-2 gap-3 rounded-md border border-border bg-muted/40 p-3 sm:grid-cols-4">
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
      {sinSaldo(vista) && (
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
