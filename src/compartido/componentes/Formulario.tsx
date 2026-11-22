import { useState, useEffect, useRef } from "react";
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
  bloqueo,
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
  /** Si hay texto, se muestra junto a los botones y el envío queda desactivado (por ejemplo, sin saldo). */
  bloqueo?: string | undefined;
}) {
  const [escritos, setValores] = useState(inicial);
  // Un campo bloqueado (`valorFijo`) vale siempre lo que dice su regla, aunque antes se haya escrito otra cosa.
  const fijos = campos.flatMap((c) => {
    const fijo = c.dinamico?.(escritos).valorFijo;
    return fijo === undefined ? [] : [[c.clave, fijo] as const];
  });
  const valores = fijos.length ? { ...escritos, ...Object.fromEntries(fijos) } : escritos;
  const [error, setError] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [archivo, setArchivo] = useState<File>();
  const [subiendo, setSubiendo] = useState(false);
  const formulario = useRef<HTMLFormElement>(null);
  const accion = useAccion(nombre);
  const avisar = useRef(alCambiar);
  avisar.current = alCambiar;
  const ultimos = useRef(valores);
  ultimos.current = valores;
  useEffect(() => {
    const t = setTimeout(() => avisar.current?.(ultimos.current), 300);
    return () => clearTimeout(t);
  }, [escritos]);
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
  const grupos = agrupar(campos);
  // El ancho sale del grupo con más columnas: motivo solo = angosto; ficha completa = ancho.
  const ancho = ANCHOS[Math.max(1, ...grupos.map((g) => columnasDe(g.campos).n))] ?? ANCHOS[1];
  return (
    <Dialog
      open
      onOpenChange={(abierto) => {
        if (!abierto && !ocupado) alCerrar();
      }}
    >
      <DialogContent
        className={`${ancho} flex max-h-[92dvh] w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden rounded-lg border-border bg-card p-0 shadow-panel [&>button]:min-w-11`}
      >
        <DialogHeader className="border-b border-border px-6 py-4 pr-16">
          <DialogTitle className="text-2xl font-extrabold leading-tight">{titulo}</DialogTitle>
        </DialogHeader>
        <form ref={formulario} onSubmit={enviar} noValidate className="flex min-h-0 flex-col">
          <div className="grid gap-5 overflow-y-auto px-6 py-5">
            {grupos.map((g, i) => (
              <section key={g.titulo ?? i} className="grid gap-3">
                {g.titulo && (
                  <h3 className="border-b border-border pb-1 text-base font-bold text-primary">
                    {g.titulo}
                  </h3>
                )}
                <div className={`grid items-start gap-x-5 gap-y-3 ${columnasDe(g.campos).clase}`}>
                  {g.campos.map((c) => (
                    <CampoFormulario
                      key={c.clave}
                      campo={c.dinamico ? { ...c, ...c.dinamico(valores) } : c}
                      valor={valores[c.clave] ?? ""}
                      error={errores[c.clave] ?? ""}
                      alCambiar={(v) => cambiar(c.clave, v)}
                      alArchivo={setArchivo}
                    />
                  ))}
                </div>
              </section>
            ))}
            {resumen}
            {error && (error === validacion.revise || !Object.values(errores).some(Boolean)) && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
          </div>
          <div className="flex flex-col-reverse gap-3 border-t border-border bg-muted/40 px-6 py-3 sm:flex-row sm:items-center sm:justify-end">
            {bloqueo && (
              <p role="status" className="text-base font-medium sm:mr-auto">
                {bloqueo}
              </p>
            )}
            <Button type="button" variant="outline" onClick={alCerrar}>
              {textos.comun.volver}
            </Button>
            <Button disabled={ocupado || Boolean(bloqueo)}>
              {ocupado ? textos.comun.enviando : (etiquetaEnviar ?? textos.comun.guardar)}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const ANCHOS: Record<number, string> = { 1: "max-w-lg", 2: "max-w-2xl", 3: "max-w-4xl" };
type Grupo = { titulo: string | undefined; campos: Campo[] };
/** Junta los campos seguidos que comparten subtítulo; cada grupo se acomoda por su cuenta. */
function agrupar(campos: Campo[]): Grupo[] {
  const grupos: Grupo[] = [];
  for (const c of campos) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.titulo === c.seccion) ultimo.campos.push(c);
    else grupos.push({ titulo: c.seccion, campos: [c] });
  }
  return grupos;
}
/** Columnas según cuántos campos cortos hay: 4 van de a 2 (sin dejar uno huérfano), 3 o 6 de a 3. */
function columnasDe(campos: Campo[]): { n: number; clase: string } {
  const cortos = campos.filter((c) => !["area", "dias", "casilla"].includes(c.tipo ?? "")).length;
  if (cortos <= 1) return { n: 1, clase: "" };
  if (cortos === 2 || cortos === 4) return { n: 2, clase: "sm:grid-cols-2" };
  return { n: 3, clase: "sm:grid-cols-2 lg:grid-cols-3" };
}
