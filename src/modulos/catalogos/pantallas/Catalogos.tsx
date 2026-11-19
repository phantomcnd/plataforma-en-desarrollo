import { useState } from "react";
import { useConsulta } from "@/compartido/datos/consultas";
import type { Lista, Fila } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { textos, etiqueta } from "@/compartido/textos/textos";
import { numeroOpcional } from "@/compartido/utilidades/numeroOpcional";
const camposCatalogo: Record<string, string[]> = {
  departamentos: ["nombre", "jefe_id"],
  regimenes: ["nombre"],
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
    "vigente_desde",
  ],
  parametros: ["clave", "valor", "vigente_desde"],
};
const numericos = [
  "maximo",
  "almuerzo_min",
  "tolerancia_min",
  "horas_turno",
  "horas_descanso",
  "valor",
];
export function Catalogos() {
  const [catalogo, setCatalogo] = useState("departamentos");
  const [pagina, setPagina] = useState(1);
  const [editando, setEditando] = useState<Fila | null>();
  const [valores, setValores] = useState<Record<string, string>>({});
  const jefes = useConsulta<Lista>("buscar_personas", { p_ambito: "jefes" });
  const q = useConsulta<Lista>("listar_catalogo", {
    p_catalogo: catalogo,
    p_desplazamiento: (pagina - 1) * 25,
  });
  const clase = valores["clase"] || String(editando?.["clase"] ?? "semanal");
  const campos: Campo[] = (camposCatalogo[catalogo] ?? [])
    .filter(
      (clave) =>
        catalogo !== "horarios" ||
        (clase === "semanal"
          ? !["horas_turno", "horas_descanso", "hora_inicio", "fecha_inicio_ciclo"].includes(clave)
          : !["dias_semana", "hora_entrada", "hora_salida", "almuerzo_min"].includes(clave)),
    )
    .map((clave) => ({
      clave,
      tipo: numericos.includes(clave)
        ? "number"
        : clave.startsWith("hora_")
          ? "time"
          : clave === "fecha" || clave === "fecha_inicio_ciclo" || clave === "vigente_desde"
            ? "date"
            : "text",
      opcional: [
        "jefe_id",
        "maximo",
        "descripcion",
        "hora_entrada",
        "hora_salida",
        "almuerzo_min",
        "horas_turno",
        "horas_descanso",
        "hora_inicio",
        "fecha_inicio_ciclo",
        "dias_semana",
      ].includes(clave),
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
                : ["requiere_respaldo", "descuenta_vacaciones", "requiere_revision"].includes(clave)
                  ? [
                      { valor: "false", titulo: textos.estados.anulada },
                      { valor: "true", titulo: textos.estados.activa },
                    ]
                  : undefined,
    }));
  return (
    <Pagina
      titulo={textos.titulos.catalogos}
      subtitulo={textos.subtitulos.catalogos}
      roles={["administrador", "talento_humano"]}
      accion={
        <Button
          onClick={() => {
            setValores({});
            setEditando(null);
          }}
        >
          {textos.comun.agregar}
        </Button>
      }
    >
      <div className="mb-5 flex flex-wrap gap-3">
        {Object.entries(textos.catalogos).map(([k, v]) => (
          <Button
            key={k}
            variant="outline"
            onClick={() => {
              setCatalogo(k);
              setPagina(1);
            }}
          >
            {v}
          </Button>
        ))}
      </div>
      <TablaDatos
        consulta={q}
        columnas={catalogo === "parametros" ? ["clave", "valor"] : ["nombre", "activo"]}
        pagina={pagina}
        alPagina={setPagina}
        accion={(f) => (
          <Button
            variant="outline"
            onClick={() => {
              setValores({});
              setEditando(f);
            }}
          >
            {textos.comun.editar}
          </Button>
        )}
      />
      {editando !== undefined && (
        <Formulario
          titulo={etiqueta(catalogo)}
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
                  : ["requiere_respaldo", "descuenta_vacaciones", "requiere_revision"].includes(k)
                    ? v[k] === "true"
                    : v[k];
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
