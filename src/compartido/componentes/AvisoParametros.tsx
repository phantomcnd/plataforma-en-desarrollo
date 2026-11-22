import { Link } from "@tanstack/react-router";
import { textos } from "../textos/textos";

/**
 * El saldo no se puede calcular porque faltan parámetros de vacaciones. Talento Humano ve dónde se
 * registran; la persona, a quién avisar. Es el único aviso que se muestra por este motivo.
 */
export function AvisoParametros({ esTH }: { esTH: boolean }) {
  const p = textos.panel;
  return (
    <p role="status" className="font-medium">
      {esTH ? p.avisoParametrosTH : p.avisoParametrosPropio}{" "}
      {esTH && (
        <Link to="/catalogos" className="text-primary underline">
          {p.abrirCatalogos}
        </Link>
      )}
    </p>
  );
}
