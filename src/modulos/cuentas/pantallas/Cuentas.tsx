import { useState } from "react";
import { useConsulta } from "@/compartido/datos/consultas";
import type { Lista, Fila } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { textos } from "@/compartido/textos/textos";
export function Cuentas() {
  const [pagina, setPagina] = useState(1);
  const [fila, setFila] = useState<Fila>();
  const [accion, setAccion] = useState("");
  const q = useConsulta<Lista>("listar_cuentas", { p_desplazamiento: (pagina - 1) * 25 });
  const personas = useConsulta<Lista>("listar_personal", { p_limite: 5000 });
  const campos: Campo[] =
    accion === "rol"
      ? [
          {
            clave: "rol",
            opciones: Object.entries(textos.roles).map(([k, v]) => ({ valor: k, titulo: v })),
          },
          { clave: "motivo", tipo: "area" },
        ]
      : accion === "desvincular"
        ? [{ clave: "motivo", tipo: "area" }]
        : [
            {
              clave: "empleado_id",
              opcional: true,
              opciones:
                personas.data?.filas.map((f) => ({
                  valor: String(f["id"]),
                  titulo: String(f["nombres"]),
                })) ?? [],
            },
            { clave: "motivo", tipo: "area" },
          ];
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
            <Button
              variant="outline"
              onClick={() => {
                setFila(f);
                setAccion("rol");
              }}
            >
              {textos.cuentas.cambiar}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setFila(f);
                setAccion("ficha");
              }}
            >
              {textos.cuentas.vincular}
            </Button>
            {f["empleado_id"] && (
              <Button
                variant="outline"
                onClick={() => {
                  setFila(f);
                  setAccion("desvincular");
                }}
              >
                {textos.cuentas.desvincular}
              </Button>
            )}
          </div>
        )}
      />
      {fila && (
        <Formulario
          titulo={
            accion === "rol"
              ? textos.cuentas.cambiar
              : accion === "desvincular"
                ? textos.cuentas.desvincular
                : textos.cuentas.vincular
          }
          campos={campos}
          nombre={accion === "rol" ? "asignar_rol" : "vincular_cuenta_ficha"}
          convertir={(v) =>
            accion === "rol"
              ? { p_user_id: fila["user_id"], p_rol: v["rol"], p_motivo: v["motivo"] }
              : {
                  p_user_id: fila["user_id"],
                  p_empleado_id: accion === "desvincular" ? null : v["empleado_id"] || null,
                  p_motivo: v["motivo"],
                }
          }
          alCerrar={() => setFila(undefined)}
        />
      )}
    </Pagina>
  );
}
