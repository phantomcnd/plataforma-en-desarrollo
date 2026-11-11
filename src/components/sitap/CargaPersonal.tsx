import { useMemo, useRef, useState } from "react";
import { FileSpreadsheet, Upload, Download, ShieldCheck, AlertTriangle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Campo, Estado, Tabla, selectCls } from "./ui";
import { useEmpleados, useHorarios, useInvalidate } from "@/lib/sitap";
import { camposPersonal, descargarPlantillaPersonal, detectarCabecera, leerArchivoPersonal, lotePersonal, mapearCabeceras, prepararPersonal, type HojaPersonal, type MapeoPersonal, type FilaPersonal } from "@/lib/importar-personal";
import { exportarExcel } from "@/lib/exportar";

export function CargaPersonal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: empleados = [], isPending: loadingEmps, error: errorEmps } = useEmpleados();
  const { data: horarios = [], isPending: loadingHors, error: errorHors } = useHorarios();
  const invalidate = useInvalidate();
  const input = useRef<HTMLInputElement>(null);
  const [hojas, setHojas] = useState<HojaPersonal[]>([]);
  const [indice, setIndice] = useState(0);
  const [cabecera, setCabecera] = useState(0);
  const [mapeo, setMapeo] = useState<MapeoPersonal>({});
  const [archivo, setArchivo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [actualizar, setActualizar] = useState(true);
  const [preview, setPreview] = useState<FilaPersonal[] | null>(null);
  const [confirmado, setConfirmado] = useState(false);
  const [page, setPage] = useState(0);
  const [filtro, setFiltro] = useState(false);
  const [resultado, setResultado] = useState<{ creados: number; actualizados: number } | null>(null);
  const hoja = hojas[indice];
  const headers = hoja?.filas[cabecera] ?? [];
  const lista = useMemo(() => preview?.filter(f => !filtro || f.errores.length) ?? [], [preview, filtro]);
  const errores = preview?.filter(f => f.errores.length).length ?? 0;
  const nuevos = preview?.filter(f => f.accion === "nuevo").length ?? 0;
  const cambios = preview?.filter(f => f.accion === "actualizar").length ?? 0;
  const limpiar = () => { setPreview(null); setConfirmado(false); setPage(0); setError(""); setResultado(null); };
  const seleccionar = (h: HojaPersonal | undefined, i: number, c = h ? detectarCabecera(h.filas) : 0) => {
    limpiar(); setIndice(i); setCabecera(c); setMapeo(mapearCabeceras(h?.filas[c] ?? []));
  };
  const leer = async (file: File | undefined) => {
    if (!file) return;
    limpiar(); setBusy(true); setHojas([]); setArchivo(file.name);
    try { const hs = await leerArchivoPersonal(file); setHojas(hs); seleccionar(hs[0], 0); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo leer el archivo."); }
    finally { setBusy(false); }
  };
  const validar = () => {
    if (!hoja || loadingEmps || loadingHors || errorEmps || errorHors) return;
    limpiar();
    try { setPreview(prepararPersonal(hoja, cabecera, mapeo, empleados, horarios, actualizar)); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo validar."); }
  };
  const guardar = async () => {
    if (!preview || !confirmado || busy) return;
    setBusy(true); setError("");
    try {
      const lote = lotePersonal(preview);
      if (!lote.length) throw new Error("No hay cambios que guardar.");
      const { data, error: err } = await supabase.rpc("importar_colaboradores_sitap", { _filas: lote as unknown as Json });
      if (err) throw err;
      const r = data as { creados: number; actualizados: number };
      setResultado(r); setConfirmado(false); setPreview(null); invalidate();
      toast.success(`${r.creados} colaboradores creados · ${r.actualizados} actualizados`);
    } catch (e) { setError(e instanceof Error ? e.message : "No se guardó el lote. Revise y vuelva a validar."); setConfirmado(false); }
    finally { setBusy(false); }
  };
  return <Dialog open={open} onOpenChange={o => { if (!o && !busy) onClose(); }}>
    <DialogContent className="max-h-[90dvh] max-w-5xl overflow-y-auto">
      <DialogHeader><DialogTitle className="flex items-center gap-2"><FileSpreadsheet className="h-5 w-5 text-turquoise" />Carga masiva de colaboradores</DialogTitle></DialogHeader>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <span className="flex items-center gap-2 text-sm text-muted-foreground"><ShieldCheck className="h-4 w-4 text-success" />Talento Humano · Registro central de SITAP</span>
        <Button variant="outline" disabled={busy} onClick={() => descargarPlantillaPersonal(horarios).catch(() => toast.error("No se pudo descargar la plantilla"))}><Download className="h-4 w-4" />Plantilla Excel</Button>
      </div>
      <div className="flex flex-wrap items-center gap-3 border border-dashed border-border bg-muted/30 p-4">
        <input ref={input} type="file" accept=".xlsx,.csv" className="hidden" aria-label="Archivo de colaboradores" onChange={e => { void leer(e.target.files?.[0]); e.target.value = ""; }} />
        <Button variant="outline" disabled={busy} onClick={() => input.current?.click()}><Upload className="h-4 w-4" />Seleccionar Excel o CSV</Button>
        <div className="min-w-0 text-sm"><p className="break-all font-medium">{archivo || "Ningún archivo seleccionado"}</p><p className="text-xs text-muted-foreground">.xlsx / .csv UTF-8 · Hasta 10 MB · 2.000 colaboradores por lote</p></div>
      </div>
      {(errorEmps || errorHors) && <p role="alert" className="text-sm text-destructive">No se pudo consultar el personal o los horarios. Cierre y vuelva a intentar.</p>}
      {error && <p role="alert" className="flex items-start gap-2 text-sm text-destructive"><AlertTriangle className="h-4 w-4 shrink-0" />{error}</p>}
      {resultado && <p role="status" className="border-l-4 border-success bg-success/10 p-3 text-sm">Carga completada: {resultado.creados} colaboradores creados y {resultado.actualizados} actualizados. Fichas e historial disponibles en Gestión del personal.</p>}
      {hoja && !resultado && <>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo label="Hoja"><select aria-label="Hoja" className={selectCls} disabled={busy} value={indice} onChange={e => seleccionar(hojas[Number(e.target.value)], Number(e.target.value))}>{hojas.map((h, i) => <option key={h.nombre} value={i}>{h.nombre}</option>)}</select></Campo>
          <Campo label="Fila de encabezados"><Input type="number" min={1} max={hoja.filas.length || 1} value={cabecera + 1} disabled={busy} onChange={e => { const c = Number(e.target.value) - 1; if (Number.isInteger(c) && c >= 0 && c < hoja.filas.length) seleccionar(hoja, indice, c); }} /></Campo>
        </div>
        <details className="border-b border-border pb-3" open={!preview}>
          <summary className="cursor-pointer text-sm font-semibold">Correspondencia de columnas</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{camposPersonal.map(([k, label]) => <Campo key={k} label={label}><select aria-label={`Columna para ${label}`} disabled={busy} className={selectCls} value={mapeo[k] ?? ""} onChange={e => { limpiar(); setMapeo(prev => { const next = { ...prev }; if (e.target.value === "") delete next[k]; else next[k] = Number(e.target.value); return next; }); }}><option value="">No importar / conservar</option>{headers.flatMap((h, i) => h.trim() ? [<option key={i} value={i}>{i + 1}. {h.slice(0, 70)}</option>] : [])}</select></Campo>)}</div>
        </details>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-primary" checked={actualizar} disabled={busy} onChange={e => { limpiar(); setActualizar(e.target.checked); }} />Actualizar colaboradores existentes por código o identificación</label>
        <p className="text-xs text-muted-foreground">Las celdas vacías conservan datos existentes. Cuentas, roles e historial no se modifican. Las fórmulas deben reemplazarse por valores validados.</p>
        <div><Button variant="secondary" onClick={validar} disabled={busy || loadingEmps || loadingHors || !!errorEmps || !!errorHors}><RefreshCw className="h-4 w-4" />{loadingEmps || loadingHors ? "Consultando registros…" : "Validar y previsualizar"}</Button></div>
      </>}
      {preview && <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Filas", preview.length], ["Nuevos", nuevos], ["Actualizaciones", cambios], ["Con errores", errores]].map(([label, count]) => <div key={label} className="border-b-2 border-turquoise bg-muted/30 p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-bold">{count}</p></div>)}</div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={filtro} onChange={e => { setFiltro(e.target.checked); setPage(0); }} />Solo errores</label>
          <Button variant="outline" onClick={() => exportarExcel("Validación colaboradores", preview.map(f => ({ Fila: f.fila, Codigo: f.codigo, Colaborador: f.nombre, Accion: f.accion, Errores: f.errores.join(" · "), Avisos: f.avisos.join(" · "), Cambios: f.cambios.map(k => `${k}: ${f.anterior?.[k as keyof typeof f.anterior] ?? "—"} → ${f.datos[k as keyof typeof f.datos] ?? "—"}`).join(" · ") })), "SITAP_Validacion_Colaboradores")}><Download className="h-4 w-4" />Informe de validación</Button>
        </div>
        <Tabla><Table><TableHeader><TableRow><TableHead>Fila</TableHead><TableHead>Colaborador</TableHead><TableHead>Acción</TableHead><TableHead>Validación y cambios</TableHead></TableRow></TableHeader><TableBody>{lista.slice(page * 20, (page + 1) * 20).map(f => <TableRow key={f.fila}><TableCell>{f.fila}</TableCell><TableCell className="min-w-40"><p className="font-medium">{f.nombre}</p><p className="text-xs text-muted-foreground">{f.codigo}</p></TableCell><TableCell><Estado valor={f.errores.length ? "rechazado" : "normal"} label={f.errores.length ? "Revisar" : f.accion === "nuevo" ? "Crear" : f.accion === "actualizar" ? "Actualizar" : "Sin cambios"} /></TableCell><TableCell className="min-w-64 max-w-md whitespace-normal text-xs">{f.errores.map(msg => <p key={msg} className="text-destructive">{msg}</p>)}{f.avisos.map(msg => <p key={msg} className="text-muted-foreground">{msg}</p>)}{f.cambios.map(k => <p key={k}>{camposPersonal.find(c => c[0] === k)?.[1]}: {String(f.anterior?.[k as keyof typeof f.anterior] ?? "—")} → {String(f.datos[k as keyof typeof f.datos] ?? "—")}</p>)}</TableCell></TableRow>)}</TableBody></Table></Tabla>
        <div className="flex items-center justify-between gap-2 text-xs"><span>{lista.length} filas · Página {page + 1} de {Math.max(1, Math.ceil(lista.length / 20))}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={!page} onClick={() => setPage(page - 1)}>Anterior</Button><Button variant="outline" size="sm" disabled={(page + 1) * 20 >= lista.length} onClick={() => setPage(page + 1)}>Siguiente</Button></div></div>
        <div className="space-y-3 border-t border-border pt-4">
          <p className="text-sm font-medium">{errores ? "Corrija el archivo y vuelva a validar. No se guardará ninguna fila con errores." : "Vista previa lista. Ningún registro se ha guardado todavía."}</p>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-primary" checked={confirmado} disabled={!!errores || busy || !(nuevos + cambios)} onChange={e => setConfirmado(e.target.checked)} />Confirmo los datos laborales, cambios y saldos de vacaciones de este lote.</label>
          <Button disabled={!confirmado || !!errores || busy || !(nuevos + cambios)} onClick={() => void guardar()}><ShieldCheck className="h-4 w-4" />{busy ? "Guardando…" : `Importar ${nuevos + cambios} colaboradores`}</Button>
        </div>
      </>}
    </DialogContent>
  </Dialog>;
}