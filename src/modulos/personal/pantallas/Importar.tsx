import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Pagina } from "@/compartido/componentes/Pagina";
import { CampoSuelto } from "@/compartido/componentes/CampoSuelto";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { Input } from "@/components/ui/input";
import { textos } from "@/compartido/textos/textos";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { ImportarRevision } from "../componentes/ImportarRevision";
import { useImportacion } from "../componentes/useImportacion";
import { rolesDe } from "@/compartido/utilidades/permisos";

const t = textos.importacion;

function Paso({
  n,
  titulo,
  ayuda,
  children,
}: {
  n: number;
  titulo: string;
  ayuda: string;
  children?: ReactNode;
}) {
  return (
    <li className="flex gap-4 rounded-lg border border-border bg-card p-5 shadow-panel">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground"
      >
        {n}
      </span>
      <div className="grid min-w-0 flex-1 gap-3">
        <div>
          <h2 className="text-lg font-bold">{titulo}</h2>
          <p className="text-muted-foreground">{ayuda}</p>
        </div>
        {children}
      </div>
    </li>
  );
}

const hoy = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Guayaquil" }).format(new Date());

/** Carga de personal, de timbres o de saldos de vacaciones desde la plantilla de Excel, en cuatro pasos. */
export function Importar({
  timbres = false,
  saldos = false,
}: {
  timbres?: boolean;
  saldos?: boolean;
}) {
  const tipo = timbres ? "timbres" : saldos ? "saldos" : "personal";
  const [fechaSaldo, setFechaSaldo] = useState(hoy);
  const imp = useImportacion(tipo, fechaSaldo);
  const destino = timbres ? textos.titulos.asistencia : textos.titulos.personal;
  const fechaValida = Boolean(fechaSaldo) && fechaSaldo <= hoy();
  return (
    <Pagina
      titulo={timbres ? t.timbres : saldos ? t.saldos : t.titulo}
      subtitulo={t.nada}
      roles={rolesDe("/personal")}
      volver={timbres ? "/asistencia" : "/personal"}
    >
      <ol className="grid max-w-4xl gap-4">
        {saldos ? (
          <>
            <Paso n={1} titulo={t.saldosPasos.uno} ayuda={t.saldosPasos.unoAyuda}>
              <CampoSuelto etiqueta={t.fechaSaldo} ancho="sm:max-w-xs">
                <Input
                  type="date"
                  value={fechaSaldo}
                  max={hoy()}
                  onChange={(e) => setFechaSaldo(e.target.value)}
                />
              </CampoSuelto>
              <p className="text-muted-foreground">{t.fechaSaldoAyuda}</p>
            </Paso>
            <Paso n={2} titulo={t.saldosPasos.dos} ayuda={t.saldosPasos.dosAyuda}>
              <div>
                <Button variant="suave" onClick={imp.bajarPlantilla}>
                  <Download aria-hidden="true" />
                  {t.plantilla}
                </Button>
              </div>
            </Paso>
          </>
        ) : (
          <>
            <Paso n={1} titulo={t.pasos.uno} ayuda={t.pasos.unoAyuda}>
              <div>
                <Button variant="suave" onClick={imp.bajarPlantilla}>
                  <Download aria-hidden="true" />
                  {t.plantilla}
                </Button>
              </div>
            </Paso>
            <Paso n={2} titulo={t.pasos.dos} ayuda={t.pasos.dosAyuda} />
          </>
        )}
        <Paso n={3} titulo={t.pasos.tres} ayuda={t.pasos.tresAyuda}>
          <CampoSuelto etiqueta={t.elegir} ancho="sm:max-w-xl">
            <Input
              type="file"
              accept=".xlsx"
              disabled={imp.ocupado || (saldos && !fechaValida)}
              onChange={(e) => {
                const archivo = e.target.files?.[0];
                e.target.value = "";
                if (archivo) void imp.elegir(archivo);
              }}
            />
          </CampoSuelto>
          {imp.vista && (
            <p role="status">
              {interpolar(t.archivoElegido, { nombre: imp.archivo, n: imp.vista.total })}
            </p>
          )}
          {imp.error && (
            <p role="alert" className="text-destructive">
              {imp.error}
            </p>
          )}
          {imp.resultado && (
            <div role="status" className="grid justify-items-start gap-2 font-semibold">
              <p>
                {imp.resultado.omitidas
                  ? interpolar(t.guardadas, {
                      n: imp.resultado.aplicadas,
                      m: imp.resultado.omitidas,
                    })
                  : interpolar(t.guardadasTodas, { n: imp.resultado.aplicadas })}
              </p>
              <Button asChild variant="outline">
                <Link to={timbres ? "/asistencia" : "/personal"}>
                  {interpolar(t.irA, { destino })}
                </Link>
              </Button>
            </div>
          )}
        </Paso>
        {imp.vista && (
          <Paso n={4} titulo={t.pasos.cuatro} ayuda={t.pasos.cuatroAyuda}>
            <ImportarRevision
              tipo={tipo}
              vista={imp.vista}
              filas={imp.filas}
              motivos={imp.motivos}
              ocupado={imp.ocupado}
              alGuardar={(s) => void imp.guardar(s)}
              alBajarErrores={() => void imp.bajarErrores()}
            />
          </Paso>
        )}
      </ol>
    </Pagina>
  );
}
