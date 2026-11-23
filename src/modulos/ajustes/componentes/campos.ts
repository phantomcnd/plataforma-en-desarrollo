import type { Campo } from "@/compartido/componentes/Formulario";
import type { Fila } from "@/compartido/datos/rpc";
import { etiqueta, textos } from "@/compartido/textos/textos";
import {
  ayudasCatalogo,
  camposAjustes,
  columnasAjustes,
  opcionesAjustes,
} from "@/compartido/textos/catalogos";
import { numeroOpcional } from "@/compartido/utilidades/numeroOpcional";
import { interpolar } from "@/compartido/utilidades/plantilla";

/** Campos de cada lista. En el horario, el regreso del almuerzo se escribe como hora y se guarda como minutos. */
export const camposCatalogo: Record<string, string[]> = {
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
    "hora_almuerzo",
    "regreso_almuerzo",
    "hora_salida",
    "horas_turno",
    "horas_descanso",
    "hora_inicio",
    "fecha_inicio_ciclo",
  ],
};
// Columnas de la lista de cada pestaña (lo que se necesita ver de un vistazo).
export const columnasCatalogo: Record<string, string[]> = {
  departamentos: ["nombre", "jefe", "activo"],
  regimenes: ["nombre", "activo"],
  cargos: ["nombre", "activo"],
  tipos_novedad: ["nombre", "activo"],
  feriados: ["fecha", "nombre", "activo"],
  tipos_permiso: ["nombre", "ambito", "unidad", "descuenta_vacaciones", "activo"],
  horarios: ["nombre", "jornada", "completo", "activo"],
};
const numericos = ["maximo", "horas_turno", "horas_descanso"];
const booleanos = ["requiere_respaldo", "descuenta_vacaciones"];
const soloSemanal = [
  "dias_semana",
  "hora_entrada",
  "hora_almuerzo",
  "regreso_almuerzo",
  "hora_salida",
];
const soloRotativo = ["horas_turno", "horas_descanso", "hora_inicio", "fecha_inicio_ciclo"];
const siNo = [
  { valor: "false", titulo: textos.tandaFinal.no },
  { valor: "true", titulo: textos.tandaFinal.si },
];
const opciones = (valores: string[], titulos: Record<string, string> = {}) =>
  valores.map((x) => ({ valor: x, titulo: titulos[x] ?? etiqueta(x) }));

/** «08:00» + 60 minutos → «09:00»; y al revés, los minutos entre dos horas. */
const sumarMinutos = (hora: string, minutos: number) => {
  const [h, m] = hora.split(":").map(Number);
  const total = (h ?? 0) * 60 + (m ?? 0) + minutos;
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};
const minutosEntre = (desde: string, hasta: string) => {
  const a = desde.split(":").map(Number);
  const b = hasta.split(":").map(Number);
  return (b[0] ?? 0) * 60 + (b[1] ?? 0) - ((a[0] ?? 0) * 60 + (a[1] ?? 0));
};
const hora = (v: unknown) => (typeof v === "string" ? v.slice(0, 5) : "");

/** Campos del formulario de una lista; los del horario dependen de cómo se trabaja (fijo o por turnos). */
export function camposDe(
  catalogo: string,
  clase: string,
  jefes: { valor: string; titulo: string }[],
): Campo[] {
  return (camposCatalogo[catalogo] ?? [])
    .filter(
      (clave) =>
        catalogo !== "horarios" ||
        !(clase === "semanal" ? soloRotativo : soloSemanal).includes(clave),
    )
    .map((clave): Campo => {
      const propio = camposAjustes[clave] ?? {};
      return {
        clave,
        ...propio,
        tipo: numericos.includes(clave)
          ? "number"
          : clave === "dias_semana"
            ? "dias"
            : clave.startsWith("hora_") || clave === "regreso_almuerzo"
              ? "time"
              : clave === "fecha" || clave === "fecha_inicio_ciclo"
                ? "date"
                : clave === "descripcion"
                  ? "area"
                  : "text",
        // El almuerzo es opcional (hay horarios sin almuerzo); el resto lo exige el servidor.
        opcional: [
          "jefe_id",
          "maximo",
          "descripcion",
          "hora_almuerzo",
          "regreso_almuerzo",
        ].includes(clave),
        positivo: numericos.includes(clave),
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
            ? jefes
            : clave === "clase"
              ? opciones(["semanal", "rotativo"], opcionesAjustes)
              : clave === "ambito"
                ? opciones(["personal", "institucional"])
                : clave === "unidad"
                  ? opciones(["horas", "dias"])
                  : booleanos.includes(clave)
                    ? siNo
                    : undefined,
      };
    });
}

/** Valores iniciales al editar: listas como «1,2,3», horas como «08:00» y el regreso del almuerzo calculado. */
export function inicialDe(fila: Fila | null): Record<string, string> {
  const inicial = Object.fromEntries(
    Object.entries(fila ?? {}).map(([k, v]) => [
      k,
      Array.isArray(v) ? v.join(",") : k.startsWith("hora_") ? hora(v) : String(v ?? ""),
    ]),
  );
  const almuerzo = hora(fila?.["hora_almuerzo"]);
  const minutos = Number(fila?.["almuerzo_min"] ?? 0);
  if (almuerzo && minutos > 0) inicial["regreso_almuerzo"] = sumarMinutos(almuerzo, minutos);
  return inicial;
}

/** Lo que se envía al servidor (una fila completa: el servidor guarda «insertar o actualizar»). */
export function datosDe(
  catalogo: string,
  campos: Campo[],
  v: Record<string, string>,
  id: unknown,
): Record<string, unknown> {
  const datos: Record<string, unknown> = {};
  for (const { clave: k } of campos) {
    if (!v[k] || k === "regreso_almuerzo") continue;
    datos[k] = numericos.includes(k)
      ? numeroOpcional(v[k])
      : k === "dias_semana"
        ? v[k]?.split(",").map(Number)
        : booleanos.includes(k)
          ? v[k] === "true"
          : v[k];
  }
  if (catalogo === "horarios") {
    // Al guardar un horario completo se marca como revisado: el servidor valida que esté completo.
    datos["requiere_revision"] = false;
    if (v["hora_almuerzo"] && v["regreso_almuerzo"])
      datos["almuerzo_min"] = minutosEntre(v["hora_almuerzo"], v["regreso_almuerzo"]);
    // En un turno rotativo la base exige hora de entrada y salida, pero el cálculo usa solo la hora de inicio.
    if (datos["clase"] === "rotativo") {
      datos["hora_entrada"] ??= datos["hora_inicio"];
      datos["hora_salida"] ??= datos["hora_inicio"];
    }
  }
  if (id) datos["id"] = id;
  return datos;
}

/** Columnas calculadas para leer la lista de un vistazo (jefe, jornada del horario y si está listo). */
export function filaVisible(catalogo: string, f: Fila, jefes: Map<string, string>): Fila {
  if (catalogo === "departamentos")
    // La lista de jefes llega de a 20 (buscar_personas): si el jefe no está en ella, se dice que hay uno, no «Sin jefe».
    return {
      ...f,
      jefe: f["jefe_id"]
        ? (jefes.get(String(f["jefe_id"])) ?? columnasAjustes.jefeAsignado)
        : columnasAjustes.sinJefe,
    };
  if (catalogo !== "horarios") return f;
  const c = columnasAjustes;
  const dias = Array.isArray(f["dias_semana"]) ? f["dias_semana"].map(Number) : [];
  const nombresDias =
    dias.join(",") === "1,2,3,4,5"
      ? c.lunesViernes
      : dias.map((d) => textos.panel.dias[d - 1]?.slice(0, 3)).join(", ");
  const almuerzo = hora(f["hora_almuerzo"]);
  const jornada =
    f["clase"] === "rotativo"
      ? interpolar(c.turno, {
          turno: String(f["horas_turno"] ?? "?"),
          descanso: String(f["horas_descanso"] ?? "?"),
          hora: hora(f["hora_inicio"]),
        })
      : [
          nombresDias,
          `${hora(f["hora_entrada"])} a ${hora(f["hora_salida"])}`,
          almuerzo
            ? `${c.almuerzo} ${almuerzo} a ${sumarMinutos(almuerzo, Number(f["almuerzo_min"] ?? 0))}`
            : "",
        ]
          .filter(Boolean)
          .join(" · ");
  return { ...f, jornada, completo: f["requiere_revision"] ? c.falta : c.listo };
}
