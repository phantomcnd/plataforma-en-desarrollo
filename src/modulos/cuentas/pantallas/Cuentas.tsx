import { useState } from "react";
import { useConsulta } from "@/compartido/datos/consultas";
import type { Lista, Fila, NombreRpc } from "@/compartido/datos/rpc";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { textos } from "@/compartido/textos/textos";

type Accion = "rol" | "ficha" | "desvincular";
type Definicion = {
  titulo: string;
  nombre: NombreRpc;
  campos: Campo[];
  convertir: (v: Record<string, string>, fila: Fila) => Record<string, unknown>;
  exito?: (v: Record<string, string>) => string;
};

const opcionesRol = Object.entries(textos.roles).map(([k, v]) => ({ valor: k, titulo: v }));
const motivo: Campo = { clave: "motivo", tipo: "area" };

export function Cuentas() {
  const [pagina, setPagina] = useState(1);
  const [fila, setFila] = useState<Fila>();
  const [accion, setAccion] = useState<Accion>();
  const q = useConsulta<Lista>("listar_cuentas", { p_desplazamiento: (pagina - 1) * 25 });
  const personas = useConsulta<Lista>("listar_personal", { p_limite: 5000 });
  const opcionesFicha =
    personas.data?.filas.map((f) => ({ valor: String(f["id"]), titulo: String(f["nombres"]) })) ??
    [];
  const campoFicha: Campo = { clave: "empleado_id", opcional: true, opciones: opcionesFicha };
  const abrir = (a: Accion, f: Fila = {}) => {
    setFila(f);
    setAccion(a);
  };

  const definiciones: Record<Accion, Definicion> = {
    rol: {
      titulo: textos.cuentas.cambiar,
      nombre: "asignar_rol",
      campos: [{ clave: "rol", opciones: opcionesRol }, motivo],
      convertir: (v, f) => ({ p_user_id: f["user_id"], p_rol: v["rol"], p_motivo: v["motivo"] }),
      exito: (v) =>
        interpolar(textos.hecho.rol, {
          nombre: String(fila?.["ficha"] || fila?.["correo"] || ""),
          rol: textos.roles[v["rol"] as keyof typeof textos.roles] ?? v["rol"],
        }),
    },
    ficha: {
      titulo: textos.cuentas.vincular,
      nombre: "vincular_cuenta_ficha",
      campos: [campoFicha, motivo],
      convertir: (v, f) => ({
        p_user_id: f["user_id"],
        p_empleado_id: v["empleado_id"] || null,
        p_motivo: v["motivo"],
      }),
      exito: (v) =>
        v["empleado_id"]
          ? interpolar(textos.hecho.vinculo, {
              correo: String(fila?.["correo"] ?? ""),
              nombre: opcionesFicha.find((o) => o.valor === v["empleado_id"])?.titulo ?? "",
            })
          : textos.comun.correcto,
    },
    desvincular: {
      titulo: textos.cuentas.desvincular,
      nombre: "vincular_cuenta_ficha",
      campos: [motivo],
      convertir: (v, f) => ({
        p_user_id: f["user_id"],
        p_empleado_id: null,
        p_motivo: v["motivo"],
      }),
    },
  };
  const definicion = accion ? definiciones[accion] : undefined;

  return (
    <Pagina
      titulo={textos.titulos.cuentas}
      subtitulo={textos.subtitulos.cuentas}
      roles={["administrador"]}
    >
      <TablaDatos
        consulta={q}
        columnas={["correo", "rol", "ficha", "estado"]}
        pagina={pagina}
        alPagina={setPagina}
        accion={(f) => (
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => abrir("rol", f)}>
              {textos.cuentas.cambiar}
            </Button>
            <Button variant="outline" onClick={() => abrir("ficha", f)}>
              {textos.cuentas.vincular}
            </Button>
            {f["empleado_id"] && (
              <Button variant="outline" onClick={() => abrir("desvincular", f)}>
                {textos.cuentas.desvincular}
              </Button>
            )}
          </div>
        )}
      />
      {fila && definicion && (
        <Formulario
          titulo={definicion.titulo}
          campos={definicion.campos}
          nombre={definicion.nombre}
          exito={definicion.exito}
          convertir={(v) => definicion.convertir(v, fila)}
          alCerrar={() => setFila(undefined)}
        />
      )}
    </Pagina>
  );
}
