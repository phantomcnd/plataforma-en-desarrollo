import { Button } from "@/components/ui/button";
import { textos } from "../textos/textos";

/** El aviso de que algo no cargó, con el botón para volver a intentarlo (el mismo en listas, detalle y agenda). */
export function ErrorReintento({
  mensaje,
  alReintentar,
}: {
  mensaje: string;
  alReintentar: () => void;
}) {
  return (
    <div
      role="alert"
      className="space-y-4 rounded-md border border-border bg-card p-5 shadow-panel"
    >
      <p>{mensaje}</p>
      <Button variant="outline" onClick={alReintentar}>
        {textos.comun.reintentar}
      </Button>
    </div>
  );
}
