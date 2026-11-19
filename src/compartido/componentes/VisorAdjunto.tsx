import { useState } from "react";
import { Button } from "@/components/ui/button";
import { urlAdjunto, type BucketAdjunto } from "../datos/adjuntos";
import { errorAmigable } from "../utilidades/errores";
import { textos } from "../textos/textos";
export function VisorAdjunto({ path, bucket }: { path: string; bucket: BucketAdjunto }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <Button
        variant="outline"
        disabled={busy}
        onClick={async () => {
          const ventana = window.open("", "_blank");
          if (ventana) ventana.opener = null;
          setBusy(true);
          setError("");
          try {
            const url = await urlAdjunto(bucket, path);
            if (ventana) ventana.location.href = url;
          } catch (e) {
            ventana?.close();
            setError(errorAmigable(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {textos.tandaFinal.abrir}
      </Button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
