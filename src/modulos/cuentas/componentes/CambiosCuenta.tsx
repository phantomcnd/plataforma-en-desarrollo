import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import { textos } from "@/compartido/textos/textos";
import { cuentas as t } from "@/compartido/textos/cuentas";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { Button } from "@/components/ui/button";
import { nombreDe, ROLES_ASIGNABLES, type Cuenta, type OpcionFicha } from "../datos/cuentas";

export type Accion = "rol" | "ficha" | "desvincular";
const motivo: Campo = { clave: "motivo", tipo: "area" };

/**
 * El formulario de cada cambio sobre una cuenta: cambiar su rol, vincularla con una ficha o desvincularla.
 * El servidor valida lo mismo que aquí se avisa (0064): la pantalla solo evita el error con una explicación antes.
 */
export function CambiosCuenta({
  accion,
  cuenta,
  fichas,
  alCerrar,
  alVerCuenta,
}: {
  accion: Accion;
  cuenta: Cuenta;
  /** Fichas activas; las que ya tienen cuenta vienen marcadas. */
  fichas: OpcionFicha[];
  alCerrar: () => void;
  /** Cierra el formulario y deja la lista mostrando esa cuenta (por su correo). */
  alVerCuenta: (correo: string) => void;
}) {
  const nombre = nombreDe(cuenta);
  const rolInicial = ROLES_ASIGNABLES.includes(cuenta.rol) ? cuenta.rol : "";
  const [rolElegido, setRolElegido] = useState<string>(rolInicial);
  const [fichaElegida, setFichaElegida] = useState<string>("");

  if (accion === "rol") {
    // Talento Humano sin ficha no podría usar el sistema: se avisa antes de enviar.
    const sinFicha = rolElegido === "talento_humano" && cuenta.empleadoId === null;
    const mantieneJefatura = Boolean(
      cuenta.departamentoJefatura && rolElegido === "talento_humano",
    );
    const quitaJefatura = Boolean(
      cuenta.departamentoJefatura && rolElegido && rolElegido !== "talento_humano",
    );
    return (
      <Formulario
        titulo={interpolar(t.cambiarTitulo, { nombre })}
        campos={[
          {
            clave: "rol",
            titulo: t.rolNuevo,
            opciones: ROLES_ASIGNABLES.map((r) => ({
              valor: r,
              titulo: interpolar(t.opcionRol, {
                rol: textos.roles[r],
                descripcion: t.descripcionRol[r],
              }),
            })),
          },
          motivo,
        ]}
        nombre="asignar_rol"
        inicial={{ rol: rolInicial }}
        alCambiar={(v) => setRolElegido(v["rol"] ?? "")}
        bloqueado={sinFicha}
        resumen={
          <div className="grid gap-2 text-sm">
            <p className="text-muted-foreground">
              {t.rolesNota}{" "}
              <Link to="/flujo-aprobacion" className="font-medium text-primary underline">
                {t.verFlujo}
              </Link>
            </p>
            {sinFicha && (
              <p role="alert" className="font-medium text-destructive">
                {t.rolSinFicha}
              </p>
            )}
            {mantieneJefatura && (
              <p className="font-medium">
                {interpolar(t.conservaJefaturaRolTh, {
                  departamentos: cuenta.departamentoJefatura,
                })}
              </p>
            )}
            {quitaJefatura && (
              <p className="font-medium">
                {interpolar(t.retiraJefatura, { departamentos: cuenta.departamentoJefatura })}
              </p>
            )}
          </div>
        }
        convertir={(v) => ({ p_user_id: cuenta.userId, p_rol: v["rol"], p_motivo: v["motivo"] })}
        exito={(v) =>
          interpolar(textos.hecho.rol, {
            nombre,
            rol: textos.roles[v["rol"] as keyof typeof textos.roles] ?? v["rol"],
          })
        }
        alCerrar={alCerrar}
      />
    );
  }

  if (accion === "ficha") {
    // Una ficha solo puede tener una cuenta: si la elegida ya tiene otra, se dice cuál y qué hacer (en vez de fallar).
    const ocupada = fichas.find((f) => f.valor === fichaElegida)?.ocupadaPor ?? null;
    return (
      <Formulario
        titulo={interpolar(t.vincularTitulo, { nombre })}
        campos={[{ clave: "empleado_id", titulo: t.fichaNueva, opciones: fichas }, motivo]}
        nombre="vincular_cuenta_ficha"
        alCambiar={(v) => setFichaElegida(v["empleado_id"] ?? "")}
        bloqueado={fichas.length === 0 || ocupada !== null}
        resumen={
          <div className="grid gap-2 text-sm">
            <p className="text-muted-foreground">
              {fichas.length === 0 ? t.vincularNadie : t.vincularAyuda}
            </p>
            {ocupada !== null && (
              <div
                role="alert"
                className="grid gap-2 rounded-md border border-warning bg-warning/15 p-3"
              >
                <p className="font-bold">{interpolar(t.fichaOcupadaTitulo, { correo: ocupada })}</p>
                <p>{t.fichaOcupadaPasos}</p>
                {ocupada.includes("@") && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => alVerCuenta(ocupada)}
                  >
                    {t.verEsaCuenta}
                  </Button>
                )}
              </div>
            )}
          </div>
        }
        convertir={(v) => ({
          p_user_id: cuenta.userId,
          p_empleado_id: v["empleado_id"],
          p_motivo: v["motivo"],
        })}
        exito={(v) =>
          interpolar(textos.hecho.vinculo, {
            correo: cuenta.correo,
            nombre: fichas.find((f) => f.valor === v["empleado_id"])?.titulo ?? "",
          })
        }
        alCerrar={alCerrar}
      />
    );
  }

  return (
    <Formulario
      titulo={t.desvincular}
      campos={[motivo]}
      nombre="vincular_cuenta_ficha"
      resumen={<p>{interpolar(t.desvincularPregunta, { nombre })}</p>}
      convertir={(v) => ({ p_user_id: cuenta.userId, p_empleado_id: null, p_motivo: v["motivo"] })}
      alCerrar={alCerrar}
    />
  );
}
