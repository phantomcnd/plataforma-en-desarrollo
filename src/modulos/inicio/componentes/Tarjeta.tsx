import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import type { Users } from "lucide-react";
import { fondoIcono, type Tono } from "./AccesoRapido";

type Ruta = "/por-aprobar" | "/personal" | "/asistencia" | "/mis-solicitudes" | "/agenda";
type Icono = typeof Users;
// Un color suave por tipo de dato ayuda a reconocer cada tarjeta sin leerla; el texto sigue siendo lo principal.
const bordeArriba: Record<Tono, string> = {
  electric: "border-t-electric",
  turquoise: "border-t-turquoise",
  violet: "border-t-violet",
  orange: "border-t-orange",
};

// Una tarjeta es un enlace completo a donde se trabaja, o solo un dato (sin flechas ni gráficos).
export function Tarjeta({
  titulo,
  icono: Icon,
  tono = "electric",
  a,
  children,
}: {
  titulo: string;
  icono: Icono;
  tono?: Tono;
  a?: Ruta;
  children: ReactNode;
}) {
  const contenido = (
    <>
      <span
        className={`mb-3 flex size-10 items-center justify-center rounded-lg ${fondoIcono[tono]}`}
      >
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <h2 className="text-base font-medium text-muted-foreground">{titulo}</h2>
      <div className="mt-1 break-words font-display text-3xl font-extrabold text-foreground">
        {children}
      </div>
    </>
  );
  const clase = `block min-w-0 rounded-lg border border-t-4 border-border bg-card p-4 shadow-panel ${bordeArriba[tono]}`;
  return a ? (
    <Link to={a} className={`${clase} transition-shadow hover:shadow-md`}>
      {contenido}
    </Link>
  ) : (
    <div className={clase}>{contenido}</div>
  );
}
