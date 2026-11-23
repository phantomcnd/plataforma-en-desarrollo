const numero = new Intl.NumberFormat("es-EC", { maximumFractionDigits: 1 });
/** «1.234,5» */
export const cifra = (n: number) => numero.format(n);
/** «87,5 %»; un guion si no hay total. */
export const porcentaje = (parte: number, total: number) =>
  total > 0 ? `${numero.format((parte / total) * 100)} %` : "—";
