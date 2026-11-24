import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SelectNativo } from "@/components/ui/select-nativo";
import { textos, etiqueta } from "../textos/textos";
import { validacion } from "../textos/validacion";
import { Button } from "@/components/ui/button";
export type Campo = {
  clave: string;
  /** Rótulo propio del campo; si no hay, se usa el de su clave en el archivo de textos. */
  titulo?: string;
  /** Un número puede ser negativo (por ejemplo, restar días a un saldo). */
  negativo?: boolean;
  /** Un número debe ser mayor que cero (el servidor rechaza el cero). */
  positivo?: boolean;
  /** Fecha (o fecha y hora) mínima y máxima permitidas, en el formato del campo: «2026-11-22». */
  minimo?: string | undefined;
  maximo?: string | undefined;
  tipo?: string | undefined;
  opciones?: { valor: string; titulo: string }[] | undefined;
  opcional?: boolean | undefined;
  soloLectura?: boolean;
  /** Ejemplo de qué escribir (como el «Ej:» de Latacunga). */
  placeholder?: string;
  maxLength?: number;
  inputMode?: "numeric" | "text";
  /** Limpia lo que se escribe (por ejemplo, la cédula solo admite 10 números). */
  filtro?: (valor: string) => string;
  /** Propiedades que dependen de lo que ya se escribió en otros campos (por ejemplo, el tipo de documento). */
  dinamico?: (valores: Record<string, string>) => Partial<Campo>;
  /** Subtítulo del grupo de campos al que pertenece (se muestra al cambiar de grupo). */
  seccion?: string;
  /** Línea de ayuda bajo el campo. */
  ayuda?: string;
  /** `false` = la lista ya cargó: si viene vacía se avisa que falta agregarla en «Ajustes del sistema». */
  cargando?: boolean;
  /** La lista no se pudo cargar (no es lo mismo que «todavía no hay opciones»); `reintentar` la pide de nuevo. */
  fallo?: boolean;
  reintentar?: () => void;
  /** Solo con `dinamico`: valor que el campo debe tener ahora, aunque se haya escrito otro. */
  valorFijo?: string;
};
type Props = {
  campo: Campo;
  valor: string;
  error: string;
  alCambiar: (valor: string) => void;
  alArchivo: (archivo: File | undefined) => void;
};
/** Los campos largos (y el adjunto, para que su nombre no se corte) ocupan toda la fila; el resto se reparte en columnas. */
const esAncho = (c: Campo) => ["area", "dias", "file"].includes(c.tipo ?? "");
export function CampoFormulario({ campo: c, valor, error, alCambiar, alArchivo }: Props) {
  const base = c.titulo ?? etiqueta(c.clave);
  const nombre =
    c.opcional && !base.includes(textos.comun.opcional) ? `${base} ${textos.comun.opcional}` : base;
  const idError = `error-${c.clave}`;
  const idAyuda = `ayuda-${c.clave}`;
  const idAviso = `aviso-${c.clave}`;
  const sinOpciones = !!c.opciones && c.opciones.length === 0 && c.cargando === false && !c.fallo;
  const comunes = {
    "aria-invalid": error ? (true as const) : undefined,
    // El control queda unido a su error, su ayuda y el aviso de lista vacía o que no cargó.
    "aria-describedby":
      [
        error ? idError : "",
        c.ayuda && !error ? idAyuda : "",
        c.fallo || sinOpciones ? idAviso : "",
      ]
        .join(" ")
        .trim() || undefined,
    "aria-required": c.opcional ? undefined : (true as const),
  };
  if (c.tipo === "casilla") {
    return (
      <label className="col-span-full flex min-h-11 items-center gap-2 text-base">
        <input
          type="checkbox"
          checked={valor === "1"}
          onChange={(e) => alCambiar(e.target.checked ? "1" : "")}
        />
        {nombre}
      </label>
    );
  }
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
        {error && (
          <span id={idError} role="alert" className="text-destructive">
            {error}
          </span>
        )}
      </fieldset>
    );
  }
  return (
    <div className={`grid content-start gap-1 text-base ${esAncho(c) ? "col-span-full" : ""}`}>
      {/* La etiqueta envuelve solo el control: los avisos y el botón «Reintentar» van fuera, así no forman parte de su nombre. */}
      <label className="grid content-start gap-1">
        <span className="font-medium">{nombre}</span>
        {c.tipo === "file" ? (
          <Input
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            onChange={(e) => alArchivo(e.target.files?.[0])}
            {...comunes}
          />
        ) : c.opciones ? (
          <SelectNativo
            value={valor}
            disabled={c.soloLectura}
            onChange={(e) => alCambiar(e.target.value)}
            {...comunes}
          >
            <option value="">
              {c.opcional ? textos.comun.ninguno : validacion.elegirPlaceholder}
            </option>
            {c.opciones.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.titulo}
              </option>
            ))}
          </SelectNativo>
        ) : c.tipo === "area" ? (
          <Textarea
            rows={2}
            value={valor}
            onChange={(e) => alCambiar(e.target.value)}
            {...comunes}
          />
        ) : (
          <Input
            type={c.tipo ?? "text"}
            placeholder={c.placeholder}
            maxLength={c.maxLength}
            inputMode={c.inputMode ?? (c.tipo === "number" ? "decimal" : undefined)}
            value={valor}
            readOnly={c.soloLectura}
            {...(c.tipo === "number" ? { ...(c.negativo ? {} : { min: 0 }), step: "any" } : {})}
            {...(c.minimo ? { min: c.minimo } : {})}
            {...(c.maximo ? { max: c.maximo } : {})}
            onChange={(e) => alCambiar(e.target.value)}
            {...comunes}
          />
        )}
      </label>
      {c.ayuda && !error && (
        <span id={idAyuda} className="text-muted-foreground">
          {c.ayuda}
        </span>
      )}
      {c.fallo && (
        <div
          id={idAviso}
          role="alert"
          className="flex flex-wrap items-center gap-2 text-destructive"
        >
          <span>{validacion.falloOpciones}</span>
          {c.reintentar && (
            <Button type="button" variant="outline" onClick={c.reintentar}>
              {textos.comun.reintentar}
            </Button>
          )}
        </div>
      )}
      {sinOpciones && !error && (
        <span id={idAviso} className="text-muted-foreground">
          {validacion.sinOpciones}
        </span>
      )}
      {error && (
        <span id={idError} role="alert" className="text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}
