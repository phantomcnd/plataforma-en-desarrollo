import { useState } from "react";
import { useConsulta } from "@/compartido/datos/consultas";
import type { Lista, Fila } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { Pencil, Power } from "lucide-react";
import { textos, etiqueta } from "@/compartido/textos/textos";
import { ayudasCatalogo, catalogoUno } from "@/compartido/textos/catalogos";
import { Parametros } from "../componentes/Parametros";
import { Pestanas } from "@/compartido/componentes/Pestanas";
import { numeroOpcional } from "@/compartido/utilidades/numeroOpcional";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { POR_PAGINA } from "@/compartido/datos/rpc";
import { rolesDe } from "@/compartido/utilidades/permisos";
const camposCatalogo: Record<string, string[]> = {
  departamentos: ["nombre", "jefe_id"],
  regimenes: ["nombre"],
  cargos: ["nombre"],
  tipos_novedad: ["nombre"],
  feriados: ["fecha", "nombre"],
  tipos_permiso: [
    "nombre",
    "descripcion",
    "ambito",
    "unidad",
    "maximo",
    "requiere_respaldo",
    "descuenta_vacaciones",
  ],
  horarios: [
    "nombre",
    "clase",
    "dias_semana",
    "hora_entrada",
    "hora_salida",
    "almuerzo_min",
    "tolerancia_min",
    "horas_turno",
    "horas_descanso",
    "hora_inicio",
    "fecha_inicio_ciclo",
    "requiere_revision",
  ],
};
const numericos = ["maximo", "almuerzo_min", "tolerancia_min", "horas_turno", "horas_descanso"];
// Un tipo de permiso con «máximo», o un turno con sus horas, no puede valer cero (lo rechaza el servidor).
const positivos = ["maximo", "horas_turno", "horas_descanso"];
const booleanos = ["requiere_respaldo", "descuenta_vacaciones", "requiere_revision"];
const siNo = [
  { valor: "false", titulo: textos.tandaFinal.no },
  { valor: "true", titulo: textos.tandaFinal.si },
];
// Qué columnas muestra la lista de cada catálogo (lo que Talento Humano necesita ver de un vistazo).
const columnasCatalogo: Record<string, string[]> = {
  departamentos: ["nombre", "activo"],
  regimenes: ["nombre", "activo"],
  cargos: ["nombre", "activo"],
  tipos_novedad: ["nombre", "activo"],
  feriados: ["fecha", "nombre", "activo"],
  tipos_permiso: ["nombre", "ambito", "unidad", "activo"],
  horarios: ["nombre", "clase", "requiere_revision", "activo"],
};
export function Catalogos() {
  const [catalogo, setCatalogo] = useState("departamentos");
  const [pagina, setPagina] = useState(1);
  const [editando, setEditando] = useState<Fila | null>();
  const [cambiarEstado, setCambiarEstado] = useState<Fila>();
  const [valores, setValores] = useState<Record<string, string>>({});
  const jefes = useConsulta<Lista>("buscar_personas", { p_ambito: "jefes" });
  // Los parámetros tienen su propia pantalla (lista fija, solo se cambia el número).
  const esParametros = catalogo === "parametros";
  const q = useConsulta<Lista>(
    "listar_catalogo",
    { p_catalogo: catalogo, p_desplazamiento: (pagina - 1) * POR_PAGINA },
    !esParametros,
  );
  const clase = valores["clase"] || String(editando?.["clase"] ?? "semanal");
  const campos: Campo[] = (camposCatalogo[catalogo] ?? [])
    .filter(
      (clave) =>
        catalogo !== "horarios" ||
        (clave !== "requiere_revision" &&
          (clase === "semanal"
            ? !["horas_turno", "horas_descanso", "hora_inicio", "fecha_inicio_ciclo"].includes(
                clave,
              )
            : !["dias_semana", "hora_entrada", "hora_salida", "almuerzo_min"].includes(clave))),
    )
    .map((clave) => ({
      clave,
      tipo: numericos.includes(clave)
        ? "number"
        : clave === "dias_semana"
          ? "dias"
          : clave.startsWith("hora_")
            ? "time"
            : clave === "fecha" || clave === "fecha_inicio_ciclo"
              ? "date"
              : "text",
      opcional: [
        "jefe_id",
        "maximo",
        "descripcion",
        // Del horario solo el almuerzo es opcional: el resto de su clase lo exige el servidor.
        "almuerzo_min",
      ].includes(clave),
      positivo: positivos.includes(clave),
      // Un permiso institucional no descuenta vacaciones (regla de la base): se fija en «No».
      ...(clave === "descuenta_vacaciones"
        ? {
            dinamico: (v: Record<string, string>) =>
              v["ambito"] === "institucional"
                ? { valorFijo: "false", soloLectura: true, ayuda: ayudasCatalogo.institucional }
                : {},
          }
        : {}),
      opciones:
        clave === "jefe_id"
          ? (jefes.data?.filas.map((f) => ({
              valor: String(f["id"]),
              titulo: String(f["nombres"]),
            })) ?? [])
          : clave === "clase"
            ? ["semanal", "rotativo"].map((x) => ({ valor: x, titulo: etiqueta(x) }))
            : clave === "ambito"
              ? ["personal", "institucional"].map((x) => ({ valor: x, titulo: etiqueta(x) }))
              : clave === "unidad"
                ? ["horas", "dias"].map((x) => ({ valor: x, titulo: etiqueta(x) }))
                : booleanos.includes(clave)
                  ? siNo
                  : undefined,
    }));
  return (
    <Pagina
      titulo={textos.titulos.catalogos}
      subtitulo={textos.subtitulos.catalogos}
      roles={rolesDe("/catalogos")}
      accion={
        !esParametros && (
          <Button
            onClick={() => {
              setValores({});
              setEditando(null);
            }}
          >
            {textos.comun.agregar}
          </Button>
        )
      }
    >
      <Pestanas
        opciones={Object.entries(textos.catalogos).map(([k, v]) => ({ valor: k, titulo: v }))}
        valor={catalogo}
        alCambiar={(k) => {
          setCatalogo(k);
          setPagina(1);
        }}
      />
      {esParametros ? (
        <Parametros />
      ) : (
        <TablaDatos
          consulta={q}
          columnas={columnasCatalogo[catalogo] ?? ["nombre", "activo"]}
          pagina={pagina}
          alPagina={setPagina}
          accion={(f) => (
            <div className="flex flex-wrap gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setValores({});
                  setEditando(f);
                }}
              >
                <Pencil aria-hidden="true" />
                {textos.comun.editar}
              </Button>
              <Button variant="outline" onClick={() => setCambiarEstado(f)}>
                <Power aria-hidden="true" />
                {f["activo"] === false ? textos.tandaFinal.activar : textos.tandaFinal.desactivar}
              </Button>
            </div>
          )}
        />
      )}
      {cambiarEstado && (
        <Formulario
          titulo={
            cambiarEstado["activo"] === false
              ? textos.tandaFinal.activar
              : textos.tandaFinal.desactivar
          }
          campos={[]}
          nombre="guardar_catalogo"
          etiquetaEnviar={
            cambiarEstado["activo"] === false
              ? textos.tandaFinal.siActivar
              : textos.tandaFinal.siDesactivar
          }
          resumen={
            <p>
              {interpolar(
                cambiarEstado["activo"] === false
                  ? textos.tandaFinal.preguntaActivar
                  : textos.tandaFinal.preguntaDesactivar,
                { nombre: String(cambiarEstado["nombre"] ?? "") },
              )}
            </p>
          }
          // El servidor guarda «insertar o actualizar» y exige todos los datos obligatorios:
          // se envía la fila completa con solo «activo» cambiado (un cambio parcial falla).
          convertir={() => {
            const datos: Record<string, unknown> = {
              id: cambiarEstado["id"],
              activo: cambiarEstado["activo"] === false,
            };
            for (const k of camposCatalogo[catalogo] ?? [])
              if (cambiarEstado[k] !== null && cambiarEstado[k] !== undefined)
                datos[k] = cambiarEstado[k];
            return { p_catalogo: catalogo, p_datos: datos };
          }}
          alCerrar={() => setCambiarEstado(undefined)}
        />
      )}
      {editando !== undefined && (
        <Formulario
          titulo={interpolar(editando ? textos.comun.editarItem : textos.comun.agregarItem, {
            nombre: catalogoUno[catalogo as keyof typeof catalogoUno] ?? catalogo,
          })}
          campos={campos}
          nombre="guardar_catalogo"
          alCambiar={setValores}
          inicial={Object.fromEntries(
            Object.entries(editando ?? {}).map(([k, v]) => [
              k,
              Array.isArray(v) ? v["join"](",") : String(v ?? ""),
            ]),
          )}
          convertir={(v) => {
            const datos: Record<string, unknown> = {};
            for (const { clave: k } of campos) {
              if (!v[k]) continue;
              datos[k] = numericos.includes(k)
                ? numeroOpcional(v[k])
                : k === "dias_semana"
                  ? v[k]?.split(",").map(Number)
                  : booleanos.includes(k)
                    ? v[k] === "true"
                    : v[k];
            }
            // En un turno rotativo la base exige hora de entrada y salida, pero el cálculo usa solo
            // la hora de inicio del turno: se rellenan con ella.
            // Al guardar un horario completo se marca como revisado: el servidor valida que esté
            // completo y solo entonces el cálculo de asistencia lo usa.
            if (catalogo === "horarios") datos["requiere_revision"] = false;
            if (catalogo === "horarios" && datos["clase"] === "rotativo") {
              datos["hora_entrada"] ??= datos["hora_inicio"];
              datos["hora_salida"] ??= datos["hora_inicio"];
            }
            if (editando?.["id"]) datos["id"] = editando["id"];
            return { p_catalogo: catalogo, p_datos: datos };
          }}
          alCerrar={() => setEditando(undefined)}
        />
      )}
    </Pagina>
  );
}
