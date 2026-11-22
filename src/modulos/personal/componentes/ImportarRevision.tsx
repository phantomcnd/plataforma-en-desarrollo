import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import type { FilaLeida, TipoPlantilla } from "@/compartido/datos/plantillas";
import { textos } from "@/compartido/textos/textos";
import { interpolar } from "@/compartido/utilidades/plantilla";
import type { FilaVista, Vista } from "./useImportacion";
import { POR_PAGINA } from "@/compartido/datos/rpc";

const t = textos.importacion;

function Cifra({ titulo, n, rojo = false }: { titulo: string; n: number; rojo?: boolean }) {
  return (
    <div className="rounded-md border border-border bg-card p-4 shadow-panel">
      <p className="text-base text-muted-foreground">{titulo}</p>
      <p className={`text-3xl font-extrabold ${rojo && n > 0 ? "text-destructive" : ""}`}>{n}</p>
    </div>
  );
}

/** Paso 4: lo que el servidor encontró en el archivo, con las filas con error y el botón de guardar. */
export function ImportarRevision({
  tipo,
  vista,
  filas,
  motivos,
  ocupado,
  alGuardar,
  alBajarErrores,
}: {
  tipo: TipoPlantilla;
  vista: Vista;
  filas: FilaLeida[];
  motivos: (f: FilaVista) => string[];
  ocupado: boolean;
  alGuardar: (sobrescribir: boolean) => void;
  alBajarErrores: () => void;
}) {
  const [pagina, setPagina] = useState(1);
  const [actualizar, setActualizar] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const existentes = vista.existentes ?? 0;
  const aGuardar = vista.correctas + (actualizar ? existentes : 0);
  const clave = tipo === "personal" ? "nombres" : "codigo";
  const conError = vista.filas
    .filter((f) => f.estado === "error")
    .map((f) => ({
      id: f.fila,
      fila: filas[f.fila - 1]?.fila ?? f.fila,
      [clave]: f[clave] ?? null,
      errores: motivos(f),
    }));
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Cifra titulo={t.correctas} n={vista.correctas} />
        {tipo !== "timbres" && (
          <Cifra titulo={tipo === "saldos" ? t.existentesSaldo : t.existentes} n={existentes} />
        )}
        <Cifra titulo={t.conError} n={vista.con_error} rojo />
      </div>
      {conError.length > 0 && (
        <>
          <TablaDatos
            consulta={{
              data: {
                filas: conError.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA),
                total: conError.length,
              },
              isPending: false,
              error: null,
              refetch: () => undefined,
            }}
            columnas={["fila", clave, "errores"]}
            pagina={pagina}
            alPagina={setPagina}
          />
          <div>
            <Button variant="suave" onClick={alBajarErrores}>
              <Download aria-hidden="true" />
              {t.descargarErrores}
            </Button>
          </div>
        </>
      )}
      {tipo === "saldos" && existentes > 0 && (
        <p className="text-muted-foreground">{t.existentesAvisoSaldo}</p>
      )}
      {tipo === "personal" && existentes > 0 && (
        <div className="grid gap-1">
          <p className="text-muted-foreground">{t.existentesAviso}</p>
          <label>
            <input
              type="checkbox"
              checked={actualizar}
              onChange={(e) => (e.target.checked ? setConfirmando(true) : setActualizar(false))}
            />
            {t.actualizar}
          </label>
        </div>
      )}
      <div>
        <Button disabled={ocupado || aGuardar === 0} onClick={() => alGuardar(actualizar)}>
          {ocupado ? textos.comun.enviando : interpolar(t.guardarN, { n: aGuardar })}
        </Button>
      </div>
      <Dialog open={confirmando} onOpenChange={setConfirmando}>
        <DialogContent>
          <DialogTitle>{t.confirmarTitulo}</DialogTitle>
          <p>{t.confirmarActualizacion}</p>
          <Button
            onClick={() => {
              setActualizar(true);
              setConfirmando(false);
            }}
          >
            {textos.comun.confirmar}
          </Button>
          <Button variant="outline" onClick={() => setConfirmando(false)}>
            {textos.comun.volver}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
