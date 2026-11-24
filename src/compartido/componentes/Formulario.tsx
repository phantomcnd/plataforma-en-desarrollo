import { useState, useEffect, useRef, type MutableRefObject } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogHeader } from "@/components/ui/dialog";
import { useAccion } from "../datos/consultas";
import { textos } from "../textos/textos";
import { validacion } from "../textos/validacion";
import type { NombreRpc } from "../datos/rpc";
import { errorAmigable } from "../utilidades/errores";
import { filtrar, validarCampos } from "../utilidades/validacion";
import {
  adjuntoReutilizable,
  descartarSubido,
  subirAdjunto,
  type AdjuntoSubido,
  type BucketAdjunto,
} from "../datos/adjuntos";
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
  alError,
  alCambiar,
  resumen,
  adjuntos,
  etiquetaEnviar,
  exito,
  ejecutar,
  bloqueado,
}: {
  titulo: string;
  campos: Campo[];
  nombre: NombreRpc;
  convertir: (valores: Record<string, string>) => Record<string, unknown>;
  inicial?: Record<string, string>;
  alCerrar: () => void;
  alGuardar?: ((resultado: unknown) => void) | undefined;
  /** Permite consultar el estado del servidor si la respuesta del guardado no llegó. */
  alError?: ((error: unknown) => void | Promise<void>) | undefined;
  alCambiar?: ((valores: Record<string, string>) => void) | undefined;
  resumen?: React.ReactNode;
  adjuntos?: { bucket: BucketAdjunto; empleado: string | undefined };
  etiquetaEnviar?: string | undefined;
  exito?: string | ((valores: Record<string, string>, resultado: unknown) => string) | undefined;
  /** Otra forma de guardar (por ejemplo, una función de servidor). Por defecto llama a `nombre`. */
  ejecutar?: ((datos: Record<string, unknown>) => Promise<unknown>) | undefined;
  /** Envío desactivado; el motivo lo muestra `resumen` (una sola vez, no junto a los botones). */
  bloqueado?: boolean | undefined;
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
  // El respaldo ya subido que todavía no se guardó con nada. Si el guardado falla, al reintentar se usa el mismo (solo si sigue
  // siendo el mismo archivo, de la misma persona y en el mismo lugar). Si se cambia, se cierra o se abandona, se descarta.
  const subido = useRef<AdjuntoSubido | undefined>(undefined);
  const guardado = useRef(false);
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
  const empleadoActual = valores["empleado_id"] || adjuntos?.empleado || "";
  useEffect(() => {
    // Cambió la persona: el respaldo subido para la anterior ya no sirve.
    if (subido.current && subido.current.empleado !== empleadoActual) descartarDe(subido);
  }, [empleadoActual]);
  useEffect(
    () => () => {
      // Se cerró el formulario sin guardar: no se deja un respaldo huérfano.
      if (!guardado.current) descartarDe(subido);
    },
    [],
  );
  const elegirArchivo = (nuevo: File | undefined) => {
    if (subido.current && subido.current.archivo !== nuevo) descartarDe(subido);
    setArchivo(nuevo);
  };
  const cambiar = (clave: string, valor: string) => {
    setValores((p) => filtrar(campos, { ...p, [clave]: valor }));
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
        let actual = subido.current;
        if (!adjuntoReutilizable(actual, adjuntos.bucket, empleado, archivo)) {
          descartarDe(subido);
          actual = {
            bucket: adjuntos.bucket,
            empleado,
            archivo,
            ruta: await subirAdjunto(adjuntos.bucket, empleado, archivo),
          };
          subido.current = actual;
        }
        declarados["adjunto_path"] = actual.ruta;
      }
      const datos = convertir(declarados);
      const resultado = await (ejecutar ? ejecutar(datos) : accion.mutateAsync(datos));
      // Ya quedó guardado con su respaldo: ese archivo ahora pertenece a la solicitud y no se toca.
      guardado.current = true;
      subido.current = undefined;
      if (exito) toast.success(typeof exito === "function" ? exito(declarados, resultado) : exito);
      if (alGuardar) alGuardar(resultado);
      else alCerrar();
    } catch (err) {
      // Si la respuesta no llegó, el cambio pudo quedar hecho: se avisa distinto que en una pantalla de carga.
      const sinRespuesta =
        err instanceof TypeError ||
        (err instanceof ErrorServidor && err.codigo === "ERROR_CONEXION");
      const mensaje = sinRespuesta ? textos.errores.ERROR_CONEXION_GUARDADO : errorAmigable(err);
      setError(mensaje);
      if (err instanceof ErrorServidor) {
        try {
          const datos = JSON.parse(err.datos ?? "{}");
          if (typeof datos["campo"] === "string") setErrores({ [datos["campo"]]: mensaje });
        } catch {
          /* Solo detalle estructurado. */
        }
      }
      try {
        await alError?.(err);
      } catch {
        /* El error de verificación no reemplaza el mensaje del guardado. */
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
                      alArchivo={elegirArchivo}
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
            {ocupado && (
              <p role="status" className="text-muted-foreground sm:mr-auto">
                {textos.comun.guardando}
              </p>
            )}
            <Button type="button" variant="outline" disabled={ocupado} onClick={alCerrar}>
              {textos.comun.volver}
            </Button>
            <Button disabled={ocupado || Boolean(bloqueado)}>
              {ocupado ? textos.comun.enviando : (etiquetaEnviar ?? textos.comun.guardar)}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Pide descartar el respaldo subido que quedó sin usar y lo olvida. */
function descartarDe(ref: MutableRefObject<AdjuntoSubido | undefined>) {
  const s = ref.current;
  ref.current = undefined;
  if (s) void descartarSubido(s);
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
  const cortos = campos.filter(
    (c) => !["area", "dias", "casilla", "file"].includes(c.tipo ?? ""),
  ).length;
  if (cortos <= 1) return { n: 1, clase: "" };
  if (cortos === 2 || cortos === 4) return { n: 2, clase: "sm:grid-cols-2" };
  return { n: 3, clase: "sm:grid-cols-2 lg:grid-cols-3" };
}
