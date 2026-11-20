import { Fragment, useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogHeader } from "@/components/ui/dialog";
import { useAccion } from "../datos/consultas";
import { textos } from "../textos/textos";
import { validacion } from "../textos/validacion";
import type { NombreRpc } from "../datos/rpc";
import { errorAmigable } from "../utilidades/errores";
import { validarCampos } from "../utilidades/validacion";
import { subirAdjunto, type BucketAdjunto } from "../datos/adjuntos";
import { ErrorServidor } from "../datos/rpc";
import { CampoFormulario, type Campo } from "./CampoFormulario";
export type { Campo } from "./CampoFormulario";
export function Formulario({
  titulo,
  campos,
  nombre,
  convertir,
  inicial = {},
  alCerrar,
  alGuardar,
  alCambiar,
  resumen,
  adjuntos,
  etiquetaEnviar,
  exito,
  ejecutar,
}: {
  titulo: string;
  campos: Campo[];
  nombre: NombreRpc;
  convertir: (valores: Record<string, string>) => Record<string, unknown>;
  inicial?: Record<string, string>;
  alCerrar: () => void;
  alGuardar?: ((resultado: unknown) => void) | undefined;
  alCambiar?: ((valores: Record<string, string>) => void) | undefined;
  resumen?: React.ReactNode;
  adjuntos?: { bucket: BucketAdjunto; empleado: string | undefined };
  etiquetaEnviar?: string | undefined;
  exito?: string | ((valores: Record<string, string>) => string) | undefined;
  /** Otra forma de guardar (por ejemplo, una función de servidor). Por defecto llama a `nombre`. */
  ejecutar?: ((datos: Record<string, unknown>) => Promise<unknown>) | undefined;
}) {
  const [valores, setValores] = useState(inicial);
  const [error, setError] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [archivo, setArchivo] = useState<File>();
  const [subiendo, setSubiendo] = useState(false);
  const formulario = useRef<HTMLFormElement>(null);
  const accion = useAccion(nombre);
  const avisar = useRef(alCambiar);
  avisar.current = alCambiar;
  useEffect(() => {
    const t = setTimeout(() => avisar.current?.(valores), 300);
    return () => clearTimeout(t);
  }, [valores]);
  const cambiar = (clave: string, valor: string) => {
    setValores((p) => ({ ...p, [clave]: valor }));
    setErrores((p) => (p[clave] ? { ...p, [clave]: "" } : p));
  };
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subiendo || accion.isPending) return;
    setError("");
    const fallos = validarCampos(campos, valores);
    const sinArchivo = campos.find((c) => c.tipo === "file" && !c.opcional && !archivo);
    if (sinArchivo) fallos[sinArchivo.clave] = validacion.obligatorio;
    setErrores(fallos);
    if (Object.keys(fallos).length) {
      setError(validacion.revise);
      // Lleva el foco al primer dato mal llenado para que no tenga que buscarlo.
      setTimeout(
        () => formulario.current?.querySelector<HTMLElement>("[aria-invalid]")?.focus(),
        0,
      );
      return;
    }
    try {
      setSubiendo(true);
      const declarados = Object.fromEntries(
        campos
          .filter((c) => c.tipo !== "file")
          .map((c) => [c.clave, (valores[c.clave] ?? "").trim()]),
      );
      if (archivo && adjuntos) {
        const empleado = declarados["empleado_id"] || adjuntos.empleado;
        if (!empleado) throw new ErrorServidor("SIN_FICHA");
        declarados["adjunto_path"] = await subirAdjunto(adjuntos.bucket, empleado, archivo);
      }
      const datos = convertir(declarados);
      const resultado = await (ejecutar ? ejecutar(datos) : accion.mutateAsync(datos));
      if (exito) toast.success(typeof exito === "function" ? exito(declarados) : exito);
      if (alGuardar) alGuardar(resultado);
      else alCerrar();
    } catch (err) {
      const mensaje = errorAmigable(err);
      setError(mensaje);
      if (err instanceof ErrorServidor) {
        try {
          const datos = JSON.parse(err.datos ?? "{}");
          if (typeof datos["campo"] === "string") setErrores({ [datos["campo"]]: mensaje });
        } catch {
          /* Solo detalle estructurado. */
        }
      }
    } finally {
      setSubiendo(false);
    }
  };
  const ocupado = accion.isPending || subiendo;
  // Una sola medida para todos los formularios; solo las confirmaciones sin campos son angostas.
  const ancho = campos.length ? "max-w-4xl" : "max-w-lg";
  return (
    <Dialog
      open
      onOpenChange={(abierto) => {
        if (!abierto && !ocupado) alCerrar();
      }}
    >
      <DialogContent
        className={`${ancho} max-h-[96dvh] overflow-y-auto rounded-lg border-border bg-card p-5 shadow-panel [&>button]:min-w-11`}
      >
        <DialogHeader>
          <DialogTitle className="text-2xl font-extrabold">{titulo}</DialogTitle>
        </DialogHeader>
        <form ref={formulario} onSubmit={enviar} noValidate className="grid gap-4">
          <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {campos.map((c, i) => (
              <Fragment key={c.clave}>
                {c.seccion && c.seccion !== campos[i - 1]?.seccion && (
                  <h3 className="col-span-full border-b border-border pb-1 text-base font-bold text-primary">
                    {c.seccion}
                  </h3>
                )}
                <CampoFormulario
                  campo={c.dinamico ? { ...c, ...c.dinamico(valores) } : c}
                  valor={valores[c.clave] ?? ""}
                  error={errores[c.clave] ?? ""}
                  alCambiar={(v) => cambiar(c.clave, v)}
                  alArchivo={setArchivo}
                />
              </Fragment>
            ))}
          </div>
          {resumen}
          {error && (error === validacion.revise || !Object.values(errores).some(Boolean)) && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button disabled={ocupado}>
              {ocupado ? textos.comun.enviando : (etiquetaEnviar ?? textos.comun.guardar)}
            </Button>
            <Button type="button" variant="outline" onClick={alCerrar}>
              {textos.comun.volver}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
