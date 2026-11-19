import { useState } from "react";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { leerArchivo } from "@/compartido/utilidades/archivoTabular";
import { llamarRpc, type Lista } from "@/compartido/datos/rpc";
import { useAccion } from "@/compartido/datos/consultas";
import { textos } from "@/compartido/textos/textos";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { descargar } from "@/compartido/datos/exportar";
export function Importar({ timbres = false }: { timbres?: boolean }) {
  const [filas, setFilas] = useState<Record<string, string>[]>([]);
  const [preview, setPreview] = useState<Lista>();
  const [pagina, setPagina] = useState(1);
  const [error, setError] = useState("");
  const [actualizar, setActualizar] = useState(false);
  const [busy, setBusy] = useState(false);
  const accion = useAccion(
    timbres ? "confirmar_importacion_timbres" : "confirmar_importacion_personal",
  );
  const validar = async () => {
    setBusy(true);
    try {
      setPreview(
        await llamarRpc<Lista>(
          timbres ? "previsualizar_importacion_timbres" : "previsualizar_importacion_personal",
          { p_filas: filas },
        ),
      );
      setError("");
    } catch (e) {
      setError(errorAmigable(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Pagina
      titulo={timbres ? textos.importacion.timbres : textos.importacion.titulo}
      subtitulo={textos.importacion.nada}
      roles={["administrador", "talento_humano"]}
    >
      <Button
        variant="outline"
        onClick={() =>
          descargar(
            new Blob(
              [
                timbres
                  ? "codigo,fecha,hora,tipo\n"
                  : "nombres,tipo_documento,documento,correo,cargo,departamento,tipo_personal,regimen,horario,fecha_ingreso\n",
              ],
              { type: "text/csv" },
            ),
            "SITAP.csv",
          )
        }
      >
        {textos.importacion.plantilla}
      </Button>
      <label className="my-5 block">
        {textos.importacion.elegir}
        <Input
          className="mt-2"
          type="file"
          accept=".csv,.xlsx"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              setFilas(await leerArchivo(f));
              setPreview(undefined);
              setError("");
            } catch {
              setError(textos.importacion.error);
            }
          }}
        />
      </label>
      <Button disabled={busy} onClick={() => validar()}>
        {textos.importacion.validar}
      </Button>
      {error && (
        <p className="my-4 text-destructive" role="alert">
          {error}
        </p>
      )}
      {preview && (
        <>
          <TablaDatos
            consulta={{
              data: {
                filas: preview.filas.slice((pagina - 1) * 25, pagina * 25),
                total: preview.total,
              },
              isPending: false,
              error: null,
              refetch: validar,
            }}
            columnas={["nombres", "estado", "errores"]}
            pagina={pagina}
            alPagina={setPagina}
          />
          {!timbres && (
            <label className="my-5 block">
              <input
                type="checkbox"
                checked={actualizar}
                onChange={(e) => setActualizar(e.target.checked)}
              />
              {textos.importacion.actualizar}
            </label>
          )}
          <Button
            disabled={accion.isPending}
            onClick={async () => {
              try {
                await accion.mutateAsync({
                  p_filas: filas,
                  ...(!timbres ? { p_sobrescribir_existentes: actualizar } : {}),
                });
                setPreview(undefined);
                setError(textos.comun.correcto);
              } catch (e) {
                setError(errorAmigable(e));
              }
            }}
          >
            {textos.importacion.confirmar}
          </Button>
        </>
      )}
    </Pagina>
  );
}
