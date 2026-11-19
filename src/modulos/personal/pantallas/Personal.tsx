import { useState } from "react";
import { useConsulta } from "@/compartido/datos/consultas";
import type { Lista, Fila } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { textos, etiqueta } from "@/compartido/textos/textos";
export function Personal({ equipo = false }: { equipo?: boolean }) {
  const [pagina, setPagina] = useState(1);
  const [buscar, setBuscar] = useState("");
  const [ejemplo, setEjemplo] = useState(false);
  const [editar, setEditar] = useState<Fila | null>();
  const q = useConsulta<Lista>("listar_personal", {
    p_buscar: buscar,
    p_desplazamiento: (pagina - 1) * 25,
    p_mostrar_ejemplo: ejemplo,
  });
  const dep = useConsulta<Lista>("listar_catalogo", {
    p_catalogo: "departamentos",
    p_limite: 5000,
  });
  const hor = useConsulta<Lista>("listar_catalogo", { p_catalogo: "horarios", p_limite: 5000 });
  const reg = useConsulta<Lista>("listar_catalogo", { p_catalogo: "regimenes", p_limite: 5000 });
  const opciones = (lista?: Lista) =>
    lista?.filas.map((f) => ({ valor: String(f["id"]), titulo: String(f["nombre"]) })) ?? [];
  const campos: Campo[] = [
    { clave: "nombres" },
    {
      clave: "tipo_documento",
      opciones: ["cedula", "pasaporte"].map((x) => ({ valor: x, titulo: etiqueta(x) })),
    },
    { clave: "documento" },
    { clave: "correo", tipo: "email", opcional: true },
    { clave: "cargo" },
    { clave: "departamento_id", opciones: opciones(dep.data) },
    {
      clave: "tipo_personal",
      opciones: ["operativo", "administrativo"].map((x) => ({ valor: x, titulo: etiqueta(x) })),
    },
    { clave: "regimen_id", opciones: opciones(reg.data) },
    { clave: "horario_id", opciones: opciones(hor.data) },
    { clave: "fecha_ingreso", tipo: "date" },
  ];
  return (
    <Pagina
      titulo={equipo ? textos.titulos.equipo : textos.titulos.personal}
      subtitulo={equipo ? textos.subtitulos.equipo : textos.subtitulos.personal}
      roles={equipo ? ["jefe"] : ["administrador", "talento_humano"]}
      accion={!equipo && <Button onClick={() => setEditar(null)}>{textos.comun.nueva}</Button>}
    >
      <div className="mb-5 flex flex-wrap gap-3">
        <Input
          aria-label={textos.comun.buscar}
          value={buscar}
          onChange={(e) => {
            setBuscar(e.target.value);
            setPagina(1);
          }}
        />
        {!equipo && (
          <>
            <Button asChild variant="outline">
              <a href="/personal/importar">{textos.importacion.titulo}</a>
            </Button>
            <label>
              <input
                type="checkbox"
                checked={ejemplo}
                onChange={(e) => {
                  setEjemplo(e.target.checked);
                  setPagina(1);
                }}
              />
              {textos.comun.ejemplo}
            </label>
          </>
        )}
      </div>
      <TablaDatos
        consulta={q}
        columnas={["codigo", "nombres", "cargo", "departamento", "tipo_personal", "estado"]}
        pagina={pagina}
        alPagina={setPagina}
        accion={(f) => (
          <Button asChild variant="outline">
            <a href={"/personal/" + f["id"]}>{textos.comun.ver}</a>
          </Button>
        )}
      />
      {editar !== undefined && (
        <Formulario
          titulo={textos.comun.nueva}
          campos={campos}
          nombre="guardar_funcionario"
          convertir={(v) => ({ p_datos: v })}
          alCerrar={() => setEditar(undefined)}
        />
      )}
    </Pagina>
  );
}
