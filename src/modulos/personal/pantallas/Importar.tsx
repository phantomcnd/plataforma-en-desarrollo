import { useState } from "react";
import { Pagina } from "@/compartido/componentes/Pagina";
import { CampoSuelto } from "@/compartido/componentes/CampoSuelto";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { leerArchivo } from "@/compartido/utilidades/archivoTabular";
import { llamarRpc, ErrorServidor, type Lista } from "@/compartido/datos/rpc";
import { useAccion } from "@/compartido/datos/consultas";
import { textos } from "@/compartido/textos/textos";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { descargarLibro } from "@/compartido/datos/plantillasExcel";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
export function Importar({ timbres = false }: { timbres?: boolean }) {
  const [filas, setFilas] = useState<Record<string, string>[]>([]);
  const [preview, setPreview] = useState<Lista>();
  const [pagina, setPagina] = useState(1);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [actualizar, setActualizar] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmacion, setConfirmacion] = useState(false);
  const errores = preview?.filas.filter((f) => f["estado"] === "error") ?? [];
  const correctas =
    preview?.filas.filter(
      (f) => f["estado"] === "correcta" || (!timbres && actualizar && f["estado"] === "existente"),
    ) ?? [];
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
          descargarLibro(
            timbres ? textos.tandaFinal.plantillaTimbres : textos.tandaFinal.plantillaPersonal,
          )
        }
      >
        {textos.importacion.plantilla}
      </Button>
      <div className="my-5">
        <CampoSuelto etiqueta={textos.importacion.elegir} ancho="sm:max-w-xl">
          <Input
            type="file"
            accept=".csv,.xlsx"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                setFilas(await leerArchivo(f));
                setPreview(undefined);
                setError("");
                setExito("");
              } catch {
                setError(textos.importacion.error);
              }
            }}
          />
        </CampoSuelto>
      </div>
      <Button disabled={busy} onClick={() => validar()}>
        {textos.importacion.validar}
      </Button>
      {error && (
        <p className="my-4 text-destructive" role="alert">
          {error}
        </p>
      )}
      {exito && (
        <p className="my-4 font-semibold" role="status">
          {exito}
        </p>
      )}
      {preview && (
        <>
          <p className="my-4">
            {interpolar(textos.tandaFinal.resumenImportacion, {
              n: correctas.length,
              m: errores.length,
            })}
          </p>
          {errores.length > 0 && (
            <Button
              variant="outline"
              onClick={() => {
                const columnas = timbres
                  ? textos.tandaFinal.plantillaTimbres
                  : textos.tandaFinal.plantillaPersonal;
                return descargarLibro(
                  [...columnas, textos.tandaFinal.motivos],
                  errores.map((f) => {
                    const original = filas[Number(f["fila"]) - 1] ?? {};
                    return [
                      ...columnas.map((k) => original[k] ?? ""),
                      Array.isArray(f["errores"])
                        ? f["errores"]
                            .map((c) => errorAmigable(new ErrorServidor(String(c))))
                            .join("; ")
                        : "",
                    ];
                  }),
                );
              }}
            >
              {textos.tandaFinal.errores}
            </Button>
          )}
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
                onChange={(e) => {
                  if (e.target.checked) setConfirmacion(true);
                  else setActualizar(false);
                }}
              />
              {textos.importacion.actualizar}
            </label>
          )}
          <Button
            disabled={accion.isPending || correctas.length === 0}
            onClick={async () => {
              try {
                const r = await accion.mutateAsync({
                  p_filas: filas,
                  ...(!timbres ? { p_sobrescribir_existentes: actualizar } : {}),
                });
                const n =
                  typeof r === "object" && r !== null && "aplicadas" in r ? r["aplicadas"] : null;
                setPreview(undefined);
                setError("");
                setExito(
                  typeof n === "number"
                    ? interpolar(textos.tandaFinal.importadas, { n })
                    : textos.comun.correcto,
                );
              } catch (e) {
                setExito("");
                setError(errorAmigable(e));
              }
            }}
          >
            {textos.importacion.confirmar}
          </Button>
        </>
      )}
      <Dialog open={confirmacion} onOpenChange={setConfirmacion}>
        <DialogContent>
          <DialogTitle>{textos.tandaFinal.confirmacion}</DialogTitle>
          <p>{textos.tandaFinal.confirmarActualizacion}</p>
          <Button
            onClick={() => {
              setActualizar(true);
              setConfirmacion(false);
            }}
          >
            {textos.comun.confirmar}
          </Button>
          <Button variant="outline" onClick={() => setConfirmacion(false)}>
            {textos.comun.volver}
          </Button>
        </DialogContent>
      </Dialog>
    </Pagina>
  );
}
