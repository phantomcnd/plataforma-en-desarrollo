import { textos, etiqueta } from "../textos/textos";
import { fechaCorta, horaCorta } from "./fecha";
const decimales = new Intl.NumberFormat("es-EC", { maximumFractionDigits: 2 });
export function valor(v: unknown): string {
  if (Array.isArray(v))
    return v
      .map((x) =>
        typeof x === "string" && x in textos.errores
          ? textos.errores[x as keyof typeof textos.errores]
          : valor(x),
      )
      .join("; ");
  if (typeof v === "boolean") return v ? textos.tandaFinal.si : textos.tandaFinal.no;
  if (v === null || v === undefined || v === "") return textos.comun.noRegistrado;
  if (typeof v === "object") return textos.comun.noRegistrado;
  // Los días se acumulan a diario y llegan con muchos decimales: «33,08», no «33.082191780821915».
  if (typeof v === "number" && !Number.isInteger(v)) return decimales.format(v);
  const s = String(v);
  const fecha = fechaCorta(s) ?? horaCorta(s);
  if (fecha) return fecha;
  const traducida = etiqueta(s);
  return traducida !== textos.comun.noRegistrado ? traducida : s;
}
