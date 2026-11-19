import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogTitle, DialogHeader } from "@/components/ui/dialog";
import { useAccion } from "../datos/consultas";
import { textos, etiqueta } from "../textos/textos";
import type { NombreRpc } from "../datos/rpc";
import { errorAmigable } from "../utilidades/errores";
export type Campo = {
  clave: string;
  tipo?: string | undefined;
  opciones?: { valor: string; titulo: string }[] | undefined;
  opcional?: boolean | undefined;
};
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
}) {
  const [valores, setValores] = useState(inicial);
  const [error, setError] = useState("");
  const accion = useAccion(nombre);
  useEffect(() => {
    const t = setTimeout(() => alCambiar?.(valores), 300);
    return () => clearTimeout(t);
  }, [valores]);
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const resultado = await accion.mutateAsync(convertir(valores));
      if (alGuardar) alGuardar(resultado);
      else alCerrar();
    } catch (err) {
      setError(errorAmigable(err));
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(abierto) => {
        if (!abierto && !accion.isPending) alCerrar();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-lg border-border bg-card p-6 shadow-panel [&>button]:min-w-11">
        <DialogHeader>
          <DialogTitle className="text-2xl font-extrabold">{titulo}</DialogTitle>
        </DialogHeader>
        <form onSubmit={enviar} className="space-y-4">
          {campos.map((c) => (
            <label className="grid gap-1.5 text-base" key={c.clave}>
              <span className="font-medium">
                {etiqueta(c.clave)} {c.opcional ? textos.comun.opcional : ""}
              </span>
              {c.opciones ? (
                <select
                  className="min-h-11 w-full rounded-md border border-input bg-background px-3"
                  value={valores[c.clave] ?? ""}
                  required={!c.opcional}
                  onChange={(e) => setValores((p) => ({ ...p, [c.clave]: e.target.value }))}
                >
                  <option value="">{textos.comun.noRegistrado}</option>
                  {c.opciones.map((o) => (
                    <option key={o.valor} value={o.valor}>
                      {o.titulo}
                    </option>
                  ))}
                </select>
              ) : c.tipo === "area" ? (
                <Textarea
                  required={!c.opcional}
                  minLength={c.clave === "motivo" ? 10 : undefined}
                  value={valores[c.clave] ?? ""}
                  onChange={(e) => setValores((p) => ({ ...p, [c.clave]: e.target.value }))}
                />
              ) : (
                <Input
                  required={!c.opcional}
                  type={c.tipo ?? "text"}
                  value={valores[c.clave] ?? ""}
                  onChange={(e) => setValores((p) => ({ ...p, [c.clave]: e.target.value }))}
                />
              )}
            </label>
          ))}
          {resumen}
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button disabled={accion.isPending}>
              {accion.isPending ? textos.comun.enviando : textos.comun.guardar}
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
