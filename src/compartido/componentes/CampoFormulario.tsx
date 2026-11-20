import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { textos, etiqueta } from "../textos/textos";
import { validacion } from "../textos/validacion";
export type Campo = {
  clave: string;
  tipo?: string | undefined;
  opciones?: { valor: string; titulo: string }[] | undefined;
  opcional?: boolean | undefined;
  soloLectura?: boolean;
  /** `false` = la lista ya cargó: si viene vacía se avisa que falta agregarla en Catálogos. */
  cargando?: boolean;
};
type Props = {
  campo: Campo;
  valor: string;
  error: string;
  alCambiar: (valor: string) => void;
  alArchivo: (archivo: File | undefined) => void;
};
/** Los campos largos ocupan toda la fila del formulario; el resto se reparte en columnas. */
const esAncho = (c: Campo) => c.tipo === "area" || c.tipo === "dias";
export function CampoFormulario({ campo: c, valor, error, alCambiar, alArchivo }: Props) {
  const nombre = `${etiqueta(c.clave)}${c.opcional ? ` ${textos.comun.opcional}` : ""}`;
  const idError = `error-${c.clave}`;
  const comunes = {
    "aria-invalid": error ? (true as const) : undefined,
    "aria-describedby": error ? idError : undefined,
    "aria-required": c.opcional ? undefined : (true as const),
  };
  if (c.tipo === "dias") {
    const marcados = valor.split(",").filter(Boolean);
    return (
      <fieldset className="col-span-full grid gap-1 text-base">
        <legend className="font-medium">{nombre}</legend>
        <div className="flex flex-wrap gap-x-4">
          {textos.panel.dias.map((dia, i) => {
            const n = String(i + 1);
            return (
              <label key={n} className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  checked={marcados.includes(n)}
                  onChange={(e) =>
                    alCambiar(
                      (e.target.checked ? [...marcados, n] : marcados.filter((x) => x !== n))
                        .sort()
                        .join(","),
                    )
                  }
                />
                {dia}
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  }
  const sinOpciones = !!c.opciones && c.opciones.length === 0 && c.cargando === false;
  return (
    <label className={`grid content-start gap-1 text-base ${esAncho(c) ? "col-span-full" : ""}`}>
      <span className="font-medium">{nombre}</span>
      {c.tipo === "file" ? (
        <Input
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          onChange={(e) => alArchivo(e.target.files?.[0])}
          {...comunes}
        />
      ) : c.opciones ? (
        <select
          className="min-h-11 w-full rounded-md border border-input bg-background px-3"
          value={valor}
          disabled={c.soloLectura}
          onChange={(e) => alCambiar(e.target.value)}
          {...comunes}
        >
          <option value="">
            {c.opcional ? textos.comun.noRegistrado : validacion.elegirPlaceholder}
          </option>
          {c.opciones.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.titulo}
            </option>
          ))}
        </select>
      ) : c.tipo === "area" ? (
        <Textarea rows={3} value={valor} onChange={(e) => alCambiar(e.target.value)} {...comunes} />
      ) : (
        <Input
          type={c.tipo ?? "text"}
          value={valor}
          readOnly={c.soloLectura}
          {...(c.tipo === "number" ? { min: 0, step: "any", inputMode: "decimal" as const } : {})}
          onChange={(e) => alCambiar(e.target.value)}
          {...comunes}
        />
      )}
      {sinOpciones && !error && (
        <span className="text-muted-foreground">{validacion.sinOpciones}</span>
      )}
      {error && (
        <span id={idError} role="alert" className="text-destructive">
          {error}
        </span>
      )}
    </label>
  );
}
